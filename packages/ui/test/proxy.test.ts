import { afterEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { createProxy } from '../src/proxy.ts';

const saved = { ...process.env };
afterEach(() => {
  for (const k of ['DEPLOY_ENV', 'INDEXING_APPROVED', 'SITE_PASSWORD', 'HSTS_MAX_AGE', 'HSTS_SUBDOMAINS']) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});
const call = (opts = { ga4: false } as Parameters<typeof createProxy>[0]) => createProxy(opts)(new NextRequest('https://example.test/')).headers;

describe('runtime security headers (never baked in at build time)', () => {
  it('development: noindex, no HSTS', () => {
    process.env.DEPLOY_ENV = 'development';
    const h = call();
    expect(h.get('x-robots-tag')).toContain('noindex');
    expect(h.get('strict-transport-security')).toBeNull();
  });
  it('production without approval: HSTS + noindex (fail closed)', () => {
    process.env.DEPLOY_ENV = 'production'; delete process.env.INDEXING_APPROVED;
    const h = call();
    expect(h.get('strict-transport-security')).toBe('max-age=86400');
    process.env.HSTS_MAX_AGE = '31536000'; process.env.HSTS_SUBDOMAINS = 'true';
    expect(call().get('strict-transport-security')).toBe('max-age=31536000; includeSubDomains');
    expect(h.get('x-robots-tag')).toContain('noindex');
  });
  it('production + INDEXING_APPROVED=true: indexable, but admin stays noindex', () => {
    process.env.DEPLOY_ENV = 'production'; process.env.INDEXING_APPROVED = 'true';
    expect(call().get('x-robots-tag')).toBeNull();
    expect(call({ ga4: false, alwaysNoindex: true }).get('x-robots-tag')).toContain('noindex');
  });
  it('public sites: only own script files, the same policy every time (cacheable)', () => {
    const csp = call().get('content-security-policy')!;
    expect(csp).toContain("script-src 'self';");
    expect(call().get('content-security-policy')).toBe(csp);
  });
  it('admin: nonce-based CSP, new for every request', () => {
    const csp = () => call({ ga4: false, nonce: true }).get('content-security-policy')!;
    expect(csp()).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(csp()).not.toBe(csp());
  });
  it('private preview: every address needs the password, the admin is not affected', () => {
    process.env.SITE_PASSWORD = 'secret';
    const visit = (path: string, auth?: string, publicSite = true) => createProxy({ ga4: false, publicSite })(new NextRequest(`https://example.test${path}`, { headers: auth ? { authorization: `Basic ${btoa(auth)}` } : {} })).status;
    for (const p of ['/', '/media/a/b', '/api/inquiry/', '/robots.txt']) expect(visit(p), p).toBe(401);
    expect(visit('/', 'any:wrong')).toBe(401);
    expect(visit('/', 'secret')).toBe(401);
    expect(visit('/', 'any:secret')).toBe(200);
    expect(visit('/', undefined, false)).toBe(200);
  });
  it('adds the final slash in one hop and never leaves the site', () => {
    const to = (path: string) => { const r = createProxy({ ga4: false, publicSite: true })(new NextRequest(`https://example.test${path}`)); return [r.status, r.headers.get('location')]; };
    expect(to('/faq?a=1')).toEqual([308, 'https://example.test/faq/?a=1']);
    expect(to('//evil.example/x')).toEqual([308, 'https://example.test/evil.example/x/']);
    for (const p of ['/faq/', '/robots.txt', '/media/a/w480.webp', '/api/inquiry']) expect(to(p)[0], p).toBe(200);
  });
});
