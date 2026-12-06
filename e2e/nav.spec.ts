import { expect, test } from '@playwright/test';
import { blockExternal } from './helpers';

test('navigation is keyboard operable and Escape closes menus', async ({ page }, info) => {
  await blockExternal(page);
  await page.goto('http://localhost:4002/');
  const mobile = info.project.name.startsWith('mobile');
  if (mobile) {
    const toggle = page.getByRole('button', { name: 'Menu' });
    await toggle.click();
    await expect(page.locator('#primary-nav')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#primary-nav')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
    // sticky CTA visible and not covering content at the end of the page
    await expect(page.locator('.sticky-cta')).toBeVisible();
  } else {
    const summary = page.locator('summary', { hasText: 'Experiences' });
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.nav__menu a', { hasText: 'Fishing charters' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('details[open]')).toHaveCount(0);
    await expect(summary).toBeFocused();
    await expect(page.locator('.sticky-cta')).toBeHidden();
  }
  // skip link
  await page.keyboard.press('Home');
  await page.goto('http://localhost:4002/fleet/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
});

test('small-screen pages have no automatically detectable accessibility violations', async ({ page }, info) => {
  test.skip(!info.project.name.startsWith('mobile'), 'mobile only');
  const AxeBuilder = (await import('@axe-core/playwright')).default;
  await blockExternal(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const url of ['http://localhost:4001/', 'http://localhost:4002/', 'http://localhost:4002/double-decker/', 'http://localhost:4001/plan/']) {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => `${url} ${v.id}`)).toEqual([]);
  }
});
