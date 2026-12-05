import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { authQueryScope, syncAuthSession, useAuthStore } from '@/stores/useAuthStore';
import { CALENDAR_RULES_VERSION, usesCalendarRules } from './calendarCache';

/**
 * ==============================================================================
 * INSTANCE AXIOS TERPUSAT (Kalender Bali API Client)
 * ==============================================================================
 * Menghubungkan frontend React dengan backend Go.
 * Menggunakan baseURL dari environment atau default '/api/v1' yang diteruskan via Vite Proxy.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000, // Timeout 15 detik untuk mengantisipasi jaringan lambat
});

type SessionRequest = InternalAxiosRequestConfig & {
  authSession?: { id: string; token: string; scope: string };
  authRetried?: boolean;
};

const pathsWithoutSession = new Set([
  '/login', '/register', '/refresh', '/logout', '/verify-email', '/resend-verification',
  '/forgot-password', '/verify-reset-code', '/reset-password', '/auth/google',
  '/auth/google/register', '/auth/google/link',
  '/session/refresh', '/session/logout',
  // Jadwal Piodalan publik dipakai bersama oleh Dashboard dan Kalender.
  '/puras/observances',
]);

export function webSessionRequest(binding: string) {
  return { withCredentials: true, headers: { 'Content-Type': 'application/json', 'X-Web-Session': binding } };
}

export function withBrowserAuthLock<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks;
  return locks
    ? locks.request(`kalenderbali-auth:${key}`, { signal: AbortSignal.timeout(10000) }, operation)
    : operation();
}

/**
 * ==============================================================================
 * REQUEST INTERCEPTOR: SINKRONISASI BEARER TOKEN JWT
 * ==============================================================================
 * Membaca token akses secara langsung dari Zustand useAuthStore (Single Source of Truth).
 * Mencegah anti-pattern penyimpanan ganda pada localStorage.
 */
apiClient.interceptors.request.use(
  (config: SessionRequest) => {
    if ((!config.method || config.method.toLowerCase() === 'get') && usesCalendarRules(config.url)) {
      if (config.params instanceof URLSearchParams) {
        config.params = new URLSearchParams(config.params);
        config.params.set('rules_version', CALENDAR_RULES_VERSION);
      } else {
        config.params = { ...config.params, rules_version: CALENDAR_RULES_VERSION };
      }
    }
    if (pathsWithoutSession.has(config.url ?? '')) return config;
    if (config.authSession || !config.headers.has('Authorization')) {
      const startingScope = config.authSession?.scope ?? authQueryScope(useAuthStore.getState());
      const current = syncAuthSession();
      const { sessionId, token } = current;
      if (startingScope !== authQueryScope(current)) {
        throw new axios.CanceledError('Sesi berubah.');
      }
      if (token) {
        config.headers.set('Authorization', `Bearer ${token}`);
        if (sessionId) config.authSession = { id: sessionId, token, scope: startingScope };
      }
    }
    return config;
  },
  (error) => {
    throw error;
  },
  { synchronous: true },
);

const refreshing = new Map<string, Promise<string | null>>();

export function endRejectedSession(sessionId: string, rejectedToken: string | null) {
  const current = syncAuthSession();
  if (current.sessionId === sessionId && current.token === rejectedToken) current.logout();
}

export function refreshSessionAccess(sessionId: string, rejectedToken: string | null): Promise<string | null> {
  const pending = refreshing.get(sessionId);
  if (pending) return pending;

  async function rotate() {
    const current = syncAuthSession();
    if (current.sessionId !== sessionId) return null;
    if (current.token !== rejectedToken) return current.token;
    if (!current.refreshToken && !current.webSessionId) {
      endRejectedSession(sessionId, rejectedToken);
      return null;
    }

    try {
      const baseURL = (apiClient.defaults.baseURL || '/api/v1').replace(/\/$/, '');
      const auth = current.webSessionId
        ? { url: `${baseURL}/session/refresh`, body: {}, config: webSessionRequest(current.webSessionId) }
        : { url: `${baseURL}/refresh`, body: { refresh_token: current.refreshToken }, config: { headers: { 'Content-Type': 'application/json' } } };
      const { data } = await axios.post<{ access_token: string; refresh_token?: string }>(
        auth.url, auth.body, { ...auth.config, timeout: 10000 },
      );
      const latest = syncAuthSession();
      if (latest.sessionId !== sessionId) return null;
      if (latest.token !== rejectedToken || latest.refreshToken !== current.refreshToken) return latest.token;
      if (typeof data?.access_token !== 'string' || !data.access_token) return null;
      latest.setToken(data.access_token, typeof data.refresh_token === 'string' ? data.refresh_token : undefined);
      const committed = syncAuthSession();
      return committed.sessionId === sessionId ? committed.token : null;
    } catch (error) {
      const latest = syncAuthSession();
      if (latest.sessionId !== sessionId) return null;
      if (latest.token !== rejectedToken || latest.refreshToken !== current.refreshToken) return latest.token;
      if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
        endRejectedSession(sessionId, rejectedToken);
      }
      return null;
    }
  }

  const binding = useAuthStore.getState().webSessionId;
  if (binding && !globalThis.navigator?.locks) return Promise.resolve(null);
  // shortcut: legacy JSON sessions can rotate concurrently without Web Locks, add a fallback if those browsers need multi-tab refresh.
  const request = withBrowserAuthLock(binding ?? sessionId, rotate)
    .catch(() => null)
    .finally(() => refreshing.delete(sessionId));
  refreshing.set(sessionId, request);
  return request;
}

type ApiErrorPayload = {
  error?: string | { message?: string; code?: string };
  message?: string;
  code?: string;
  reason?: string;
  remaining_attempts?: number;
  retry_at?: string | null;
  email?: string;
  pending_order?: unknown;
};

function extractErrorMessage(error: AxiosError<ApiErrorPayload>): string {
  const errorPayload = error.response?.data;
  const payloadError = errorPayload?.error;
  let errorMessage =
    (typeof payloadError === 'object' ? payloadError?.message : undefined) ||
    errorPayload?.message ||
    (typeof payloadError === 'string' ? payloadError : null);

  if (!errorMessage) {
    if (error.response?.status === 502) {
      errorMessage = 'Server backend Go (Port 8080) sedang tidak aktif atau tidak dapat dijangkau. Silakan jalankan backend terlebih dahulu.';
    } else if (error.code === 'ERR_NETWORK') {
      errorMessage = 'Koneksi jaringan gagal. Tidak dapat menghubungi server backend.';
    } else {
      errorMessage = 'Terjadi kesalahan pada server';
    }
  }
  return errorMessage;
}

function createApiError(error: AxiosError<ApiErrorPayload>) {
  const errorPayload = error.response?.data;
  const errorMessage = extractErrorMessage(error);
  const err = new Error(errorMessage) as Error & {
    status?: number;
    code?: string;
    reason?: string;
    remainingAttempts?: number;
    retryAt?: string | null;
    email?: string;
    pendingOrder?: unknown;
    response?: typeof error.response;
  };

  err.status = error.response?.status;
  err.code = errorPayload?.code || (typeof errorPayload?.error === 'object' ? errorPayload.error?.code : undefined);
  err.reason = errorPayload?.reason;
  err.remainingAttempts = errorPayload?.remaining_attempts;
  err.retryAt = errorPayload?.retry_at;
  err.email = errorPayload?.email; // Berguna untuk error 403 EMAIL_NOT_VERIFIED
  err.pendingOrder = errorPayload?.pending_order; // Berguna untuk error 409 PENDING_ORDER_EXISTS
  err.response = error.response;
  return err;
}

/**
 * ==============================================================================
 * RESPONSE INTERCEPTOR: PENANGANAN STATUS & EKSTRAKSI ERROR BACKEND
 * ==============================================================================
 * Meneruskan respon sukses (2xx) dan mengekstrak struktur error terstandarisasi dari Go
 * (seperti: reason, remaining_attempts, retry_at, atau EMAIL_NOT_VERIFIED).
 */
apiClient.interceptors.response.use(
  (response) => {
    const session = (response.config as SessionRequest).authSession;
    if (session && authQueryScope(syncAuthSession()) !== session.scope) throw new axios.CanceledError('Sesi berubah.');
    return response;
  },
  async (error) => {
    // Pertahankan identitas pembatalan agar query tidak menganggapnya gangguan server.
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    const request = error.config as SessionRequest | undefined;
    const session = request?.authSession;
    const current = syncAuthSession();
    if (session && authQueryScope(current) !== session.scope) throw new axios.CanceledError('Sesi berubah.');
    if (request && session && !request.signal?.aborted && error.response?.status === 401) {
      if (request.authRetried || (!current.refreshToken && !current.webSessionId && current.token === session.token)) {
        endRejectedSession(session.id, session.token);
      } else {
        const token = await refreshSessionAccess(session.id, session.token);
        if (authQueryScope(syncAuthSession()) !== session.scope) throw new axios.CanceledError('Sesi berubah.');
        if (token) {
          request.authRetried = true;
          return apiClient(request);
        }
      }
    }

    return Promise.reject(createApiError(error));
  }
);
