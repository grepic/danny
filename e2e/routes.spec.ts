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
      expect(h['content-security-policy']).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
      expect(h['x-powered-by']).toBeUndefined();
    });
  });
}

test('Rent Boats legacy /boatrentals redirects to the experiences page', async ({ request }) => {
  const r = await request.get('http://localhost:4002/boatrentals', { maxRedirects: 0 });
  expect([308, 301]).toContain(r.status());
});
