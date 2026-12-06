import { NextResponse, type NextRequest } from 'next/server';

export interface CspOptions {
  ga4: boolean;
  frames?: string[];
  extraConnect?: string[];
}

export function buildCsp(nonce: string, opts: CspOptions, dev: boolean): string {
  const ga = opts.ga4 ? ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'] : [];
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${ga.join(' ')}${dev ? " 'unsafe-eval'" : ''}`,
    // Inline style attributes are used for focal points/CSS variables; no inline scripts are permitted.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: ${ga.join(' ')}`,
    `font-src 'self'`,
    `connect-src 'self' ${ga.join(' ')}${dev ? ' ws:' : ''} ${(opts.extraConnect ?? []).join(' ')}`,
    `frame-src ${(opts.frames ?? []).join(' ') || "'none'"}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ]
    .map((d) => d.replace(/\s+/g, ' ').trim())
    .join('; ');
}

export function createProxy(opts: CspOptions) {
  return function proxy(request: NextRequest) {
    const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
    const csp = buildCsp(nonce, opts, process.env.NODE_ENV === 'development');
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', csp);
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set('Content-Security-Policy', csp);
    return res;
  };
}


/** Static security headers applied to every response via next.config headers(). */
export function securityHeaders(indexing: boolean, production: boolean) {
  const h = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ];
  if (production) h.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' });
  if (!indexing) h.push({ key: 'X-Robots-Tag', value: 'noindex, nofollow' });
  return h;
}
