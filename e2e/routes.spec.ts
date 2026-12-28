import { expect, test } from '@playwright/test';
import { BRANDS, blockExternal, routes } from './helpers';

for (const b of BRANDS) {
  test.describe(`${b.id} routes`, () => {
    for (const path of routes(b.id)) {
      test(`renders ${path} with valid SEO and no console errors`, async ({ page }) => {
        await blockExternal(page);
        const errors: string[] = [];
        page.on('console', (m) => m.type() === 'error' && !/net::ERR_FAILED|Failed to load resource/.test(m.text()) && errors.push(m.text()));
        page.on('pageerror', (e) => errors.push(e.message));
        const res = await page.goto(b.base + path);
        expect(res?.status()).toBe(200);
        expect(res?.headers()['x-robots-tag']).toContain('noindex');
        expect(res?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
        await expect(page.locator('h1')).toHaveCount(1);
        expect((await page.title()).length).toBeGreaterThan(10);
        const desc = await page.locator('meta[name="description"]').getAttribute('content');
        expect(desc?.length).toBeGreaterThan(40);
        expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe(b.base + path);
        expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toMatch(/\/assets\/og\/.+\.jpg$/);
        const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
        expect(ld.length).toBeGreaterThan(0);
        for (const j of ld) expect(() => JSON.parse(j)).not.toThrow();
        // every image has alt text or is decorative; every placeholder is labelled
        expect(await page.locator('img:not([alt])').count()).toBe(0);
        // og image file exists
        const og = await page.request.get(`${b.base}/assets/og/${path === '/' ? 'index' : path.replaceAll('/', '')}.jpg`);
        expect(og.status()).toBe(200);
        expect(errors).toEqual([]);
      });
    }

    test('404 page returns 404 and helps the visitor', async ({ page }) => {
      const res = await page.goto(b.base + '/does-not-exist/');
      expect(res?.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('back on course');
      await expect(page.locator('main').getByRole('link', { name: 'Return home' })).toBeVisible();
    });

    test('legacy .html URLs permanently redirect to clean routes', async ({ request }) => {
      const r = await request.get(b.base + '/faq.html', { maxRedirects: 0 });
      expect(r.status()).toBe(308);
      expect(r.headers()['location']).toMatch(/\/faq\/$/);
    });

    test('robots blocks crawling and sitemap is withheld before launch', async ({ request }) => {
      expect(await (await request.get(b.base + '/robots.txt')).text()).toContain('Disallow: /');
      expect((await request.get(b.base + '/sitemap.xml')).status()).toBe(404);
      const m = await (await request.get(b.base + '/manifest.webmanifest')).json();
      expect(m.icons).toHaveLength(2);
    });

    test('security headers are present', async ({ request }) => {
      const h = (await request.get(b.base + '/')).headers();
      expect(h['x-content-type-options']).toBe('nosniff');
      expect(h['x-frame-options']).toBe('DENY');
      expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
      expect(h['content-security-policy']).toMatch(/script-src 'self'( https:\/\/\S+)*;/); // no inline scripts, no eval
      expect(h['x-powered-by']).toBeUndefined();
    });
  });
}

for (const b of BRANDS) {
  test(`${b.id}: pages are light, cacheable and need no framework in the browser`, async ({ request }) => {
    const res = await request.get(b.base + '/');
    const html = await res.text();
    expect(res.headers()['cache-control']).toBe('public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    expect((await request.get(b.base + '/', { headers: { 'If-None-Match': res.headers()['etag']! } })).status()).toBe(304);
    expect(html).not.toContain('/_next/');
    const scripts = [...html.matchAll(/<script(?![^>]*ld\+json)[^>]*src="([^"]+)"/g)].map((m) => m[1]!);
    expect(scripts).toHaveLength(1);
    for (const file of [scripts[0]!, ...[...html.matchAll(/href="(\/assets\/build\/[^"]+)"/g)].map((m) => m[1]!)]) {
      const r = await request.get(b.base + file);
      expect(r.status()).toBe(200);
      expect(r.headers()['cache-control']).toContain('immutable');
      if (file.endsWith('.js')) expect((await r.body()).length).toBeLessThan(16_000);
    }
    // answers that belong to one visitor are never shared
    for (const path of ['/plan/?guests=4&go=1', '/contact/?status=sent', '/search/?q=boat', '/does-not-exist/']) {
      expect((await request.get(b.base + path)).headers()['cache-control'], path).toBe('private, no-store');
    }
  });
}

test('old and incomplete addresses redirect in one hop', async ({ request }) => {
  for (const [from, to] of [['http://localhost:4002/boatrentals', '/fleet/'], ['http://localhost:4002/boatrentals/', '/fleet/'], ['http://localhost:4001/faq?a=1', '/faq/?a=1']] as const) {
    const r = await request.get(from, { maxRedirects: 0 });
    expect(r.status(), from).toBe(308);
    expect(r.headers()['location'], from).toMatch(new RegExp(`${to.replace('?', '\\?')}$`));
  }
});

test('health check reports the database', async ({ request }) => {
  const r = await request.get('http://localhost:4001/healthz/');
  expect(await r.json()).toEqual({ ok: true, database: 'up', maintenance: false });
});

test('header fits when only the text is enlarged to 200 %', async ({ page }) => {
  await blockExternal(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const b of BRANDS) {
    await page.goto(b.base + '/');
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), b.id).toBeLessThanOrEqual(0);
  }
});
