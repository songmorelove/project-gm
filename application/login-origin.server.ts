// Server configuration is the trust anchor, never request/proxy headers.
export function loginOriginStatus(request: Request): 200 | 403 | 503 {
  const development = process.env.NODE_ENV === 'development' &&
    !['validation', 'production'].includes(process.env.PROJECT_GM_ENVIRONMENT ?? '');
  const configured = process.env.PROJECT_GM_PUBLIC_ORIGIN ??
    (development ? 'http://localhost:3000' : undefined);
  if (!configured) return 503;
  try {
    const url = new URL(configured);
    const localHttp = development && url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.origin !== configured || url.hostname.includes('*') ||
        (url.protocol !== 'https:' && !localHttp)) return 503;
  } catch { return 503; }
  // Exact serialized origin comparison rejects null, missing, malformed,
  // lookalike, subdomain, scheme and port mismatches without normalization.
  return request.headers.get('origin') === configured ? 200 : 403;
}
