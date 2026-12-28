import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';

export interface CspOptions {
  /** Always send noindex (private apps such as the admin). */
  alwaysNoindex?: boolean;
  ga4: boolean;
  /** The app has inline scripts of the framework (admin). Public pages have none, so their policy is fixed and the HTML cacheable. */
  nonce?: boolean;
  frames?: string[];
  extraConnect?: string[];
  /** Public site: adds the missing slash at the end of addresses and honours SITE_PASSWORD (private preview). */
  publicSite?: boolean;
}

export function buildCsp(nonce: string | null, opts: CspOptions, dev: boolean): string {
  const ga = opts.ga4 ? ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'] : [];
  return [
    `default-src 'self'`,
    `script-src 'self' ${nonce ? `'nonce-${nonce}' 'strict-dynamic'` : ''} ${ga.join(' ')}${dev ? " 'unsafe-eval'" : ''}`,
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

/**
 * Browsers remember HSTS for the whole period, so it starts at one day. After every subdomain is known to work on HTTPS,
 * raise it with HSTS_MAX_AGE=31536000 and HSTS_SUBDOMAINS=true (docs/OPERATIONS.md).
 */
export function hstsValue(env: Record<string, string | undefined> = process.env): string {
  const age = /^\d{1,9}$/.test(env.HSTS_MAX_AGE ?? '') ? env.HSTS_MAX_AGE : '86400';
  return `max-age=${age}${env.HSTS_SUBDOMAINS === 'true' ? '; includeSubDomains' : ''}`;
}

const digest = (s: string) => createHash('sha256').update(s).digest();
/** HTTP Basic: any user name, the password from SITE_PASSWORD. */
function mayEnter(header: string | null, password: string): boolean {
  const given = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(header ?? '')?.[1];
  if (!given) return false;
  const text = Buffer.from(given, 'base64').toString('utf8');
  return text.includes(':') && timingSafeEqual(digest(text.slice(text.indexOf(':') + 1)), digest(password));
}

export function createProxy(opts: CspOptions) {
  return function proxy(request: NextRequest) {
    if (opts.publicSite) {
      const password = process.env.SITE_PASSWORD;
      if (password && !mayEnter(request.headers.get('authorization'), password)) {
        return new NextResponse('This preview is private.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Private preview", charset="UTF-8"', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
      }
      const { pathname, search } = new URL(request.url);
      if (/^\/(api|media)\//.test(pathname)) return NextResponse.next();
      // Next.js would do this before the redirects of old addresses and so make visitors go through two hops.
      if (!pathname.endsWith('/') && !pathname.split('/').pop()!.includes('.')) {
        return NextResponse.redirect(new URL(`/${pathname.replace(/^[/\\]+/, '')}/${search}`, request.url), 308);
      }
    }
    const nonce = opts.nonce ? Buffer.from(crypto.randomUUID()).toString('base64') : null;
    const csp = buildCsp(nonce, opts, process.env.NODE_ENV === 'development');
    const requestHeaders = new Headers(request.headers);
    if (nonce) {
      requestHeaders.set('x-nonce', nonce);
      requestHeaders.set('Content-Security-Policy', csp);
    }
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set('Content-Security-Policy', csp);
    // Evaluated per request (not at build time) so changing the environment never needs a rebuild
    // and a build made without DEPLOY_ENV can never ship without HSTS.
    if (process.env.DEPLOY_ENV === 'production') res.headers.set('Strict-Transport-Security', hstsValue());
    const indexing = !opts.alwaysNoindex && process.env.DEPLOY_ENV === 'production' && process.env.INDEXING_APPROVED === 'true';
    if (!indexing) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  };
}


/** Build-time static security headers (next.config). HSTS and X-Robots-Tag are added at runtime by createProxy. */
export const staticSecurityHeaders = () => securityHeaders(true, false);

/** Full header set, kept for tests/tools. */
export function securityHeaders(indexing: boolean, production: boolean) {
  const h = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ];
  if (production) h.push({ key: 'Strict-Transport-Security', value: hstsValue() });
  if (!indexing) h.push({ key: 'X-Robots-Tag', value: 'noindex, nofollow' });
  return h;
}
