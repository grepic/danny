import { expect, test } from '@playwright/test';
import { BRANDS, blockExternal, routes } from './helpers';

for (const b of BRANDS) {
  test(`${b.id}: no horizontal overflow on any route`, async ({ page }) => {
    await blockExternal(page);
    const bad: string[] = [];
    for (const path of routes(b.id)) {
      await page.goto(b.base + path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) bad.push(`${path} (+${overflow}px)`);
    }
    expect(bad).toEqual([]);
  });
}

test('text reflows at 200% zoom without horizontal scrolling (320 CSS px)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await blockExternal(page);
  for (const url of ['http://localhost:4001/', 'http://localhost:4002/', 'http://localhost:4002/plan/', 'http://localhost:4001/contact/']) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
});

test('reduced motion disables animations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:4001/');
  const d = await page.locator('.hero-a__copy').evaluate((el) => getComputedStyle(el).animationDuration);
  expect(parseFloat(d)).toBeLessThan(0.01);
});
