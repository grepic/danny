import { afterEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { createProxy } from '../src/proxy.ts';

const saved = { ...process.env };
afterEach(() => {
  for (const k of ['DEPLOY_ENV', 'INDEXING_APPROVED']) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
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
    expect(h.get('strict-transport-security')).toMatch(/max-age=31536000/);
    expect(h.get('x-robots-tag')).toContain('noindex');
  });
  it('production + INDEXING_APPROVED=true: indexable, but admin stays noindex', () => {
    process.env.DEPLOY_ENV = 'production'; process.env.INDEXING_APPROVED = 'true';
    expect(call().get('x-robots-tag')).toBeNull();
    expect(call({ ga4: false, alwaysNoindex: true }).get('x-robots-tag')).toContain('noindex');
  });
  it('sends a nonce-based CSP', () => {
    expect(call().get('content-security-policy')).toMatch(/script-src 'self' 'nonce-/);
  });
});
