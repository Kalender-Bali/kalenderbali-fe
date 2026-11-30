const invalidUrlCharacters = /[\p{Cc}\\]/u;

export function safeHttpUrl(value: unknown, allowedOrigins?: readonly string[]): string | undefined {
  if (typeof value !== 'string' || invalidUrlCharacters.test(value)) return;
  const text = value.trim();
  const authority = /^https?:\/\/([^/?#]+)/i.exec(text)?.[1];
  if (!authority || authority.includes('@')) return;

  try {
    const url = new URL(text);
    if (!allowedOrigins || allowedOrigins.includes(url.origin)) return url.href;
  } catch {
    return;
  }
}

export function loginReturnPath(from: unknown): string {
  let path = from;
  if (from && typeof from === 'object') {
    const { pathname, search = '', hash = '' } = from as { pathname?: unknown; search?: unknown; hash?: unknown };
    if (typeof pathname !== 'string' || typeof search !== 'string' || typeof hash !== 'string') return '/';
    path = pathname + search + hash;
  }

  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || invalidUrlCharacters.test(path)) return '/';
  const base = 'https://app.invalid';
  const url = new URL(path, base);
  return url.origin === base && !url.pathname.startsWith('//') ? url.pathname + url.search + url.hash : '/';
}

export function telephoneHref(value: unknown): string | undefined {
  if (typeof value !== 'string') return;
  const number = value.replace(/[ ().-]/g, '');
  if (/^\+?\d+$/.test(number)) return `tel:${number}`;
}
