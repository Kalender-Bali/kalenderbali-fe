import { safeHttpUrl } from '@/lib/safeNavigation';

export const MIDTRANS_SNAP_ORIGINS = [
  'https://app.midtrans.com',
  'https://app.sandbox.midtrans.com',
] as const;

export interface MidtransSnapClientConfig {
  snapUrl?: string;
  clientKey?: string;
}

export interface SnapPayOptions {
  onSuccess?: (result?: unknown) => void | Promise<void>;
  onPending?: (result?: unknown) => void | Promise<void>;
  onError?: (result?: unknown) => void | Promise<void>;
  onClose?: () => void;
}

export interface SnapInstance {
  pay: (token: string, options?: SnapPayOptions) => void;
}

const pendingSnapLoads = new Map<string, Promise<SnapInstance | null>>();

export function isValidMidtransSnapUrl(value: unknown): string | undefined {
  const safe = safeHttpUrl(value, MIDTRANS_SNAP_ORIGINS);
  if (!safe) return undefined;
  try {
    const parsed = new URL(safe);
    if (parsed.pathname !== '/snap/snap.js' || parsed.search !== '' || parsed.hash !== '') {
      return undefined;
    }
    return parsed.href;
  } catch {
    return undefined;
  }
}

function currentWindowSnap(): SnapInstance | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { snap?: SnapInstance }).snap;
  return candidate && typeof candidate.pay === 'function' ? candidate : null;
}

export async function loadMidtransSnap(
  config?: MidtransSnapClientConfig,
  timeoutMs = 8000,
): Promise<SnapInstance | null> {
  if (typeof window === 'undefined') return null;

  const validatedUrl = isValidMidtransSnapUrl(config?.snapUrl);
  const clientKey = typeof config?.clientKey === 'string' ? config.clientKey.trim() : '';
  const existingSnap = currentWindowSnap();

  if (typeof document === 'undefined') {
    return existingSnap;
  }

  if (!validatedUrl) {
    return existingSnap;
  }

  const existingScript = document.querySelector<HTMLScriptElement>('script[data-midtrans-snap="true"]');
  if (existingScript) {
    const sameSrc = existingScript.src === validatedUrl;
    const sameKey = (existingScript.getAttribute('data-client-key') ?? '') === clientKey;
    if (sameSrc && sameKey && existingSnap) {
      return existingSnap;
    }
    if (!sameSrc || !sameKey) {
      existingScript.remove();
    }
  } else if (existingSnap) {
    return existingSnap;
  }

  const cacheKey = `${validatedUrl}|${clientKey}`;
  const inFlight = pendingSnapLoads.get(cacheKey);
  if (inFlight) return inFlight;

  const promise = new Promise<SnapInstance | null>((resolve) => {
    const script =
      document.querySelector<HTMLScriptElement>('script[data-midtrans-snap="true"]') ??
      document.createElement('script');

    let settled = false;
    const finish = (result: SnapInstance | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
      pendingSnapLoads.delete(cacheKey);
      resolve(result);
    };

    const onLoad = () => finish(currentWindowSnap());
    const onError = () => finish(null);
    const timer = window.setTimeout(() => finish(currentWindowSnap()), timeoutMs);

    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);

    if (!script.parentNode) {
      script.type = 'text/javascript';
      script.async = true;
      script.src = validatedUrl;
      script.setAttribute('data-midtrans-snap', 'true');
      if (clientKey) {
        script.setAttribute('data-client-key', clientKey);
      }
      document.head.appendChild(script);
    } else if (currentWindowSnap()) {
      finish(currentWindowSnap());
    }
  });

  pendingSnapLoads.set(cacheKey, promise);
  return promise;
}
