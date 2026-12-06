import { expect, test } from '@playwright/test';
import { blockExternal, events } from './helpers';

const A = 'http://localhost:4001';
const R = 'http://localhost:4002';

test.beforeEach(async ({ page }) => blockExternal(page));

test('booking links point only to registered FareHarbor targets and are tracked as handoffs (not purchases)', async ({ page, context }) => {
  await page.goto(R + '/double-decker/');
  const link = page.locator('.booking a[data-track="booking_handoff"]');
  await expect(link).toHaveAttribute('href', 'https://fareharbor.com/embeds/book/doublefunwatersports-dockside/items/351504/?flow=no&full-items=yes');
  await expect(link).toHaveAttribute('rel', /noopener/);
  const popup = context.waitForEvent('page');
  await link.click();
  await (await popup).close();
  const ev = await events(page);
  expect(ev.map((e) => e.name)).toContain('booking_handoff');
  expect(ev.find((e) => e.name === 'booking_handoff')?.params).toMatchObject({ service_id: 'double-decker', placement: 'booking-panel' });
  expect(ev.some((e) => e.name === 'purchase')).toBe(false);
  expect(ev.every((e) => e.sent === false)).toBe(true); // no consent / no GA4 → nothing sent
  for (const href of await page.locator('a[href*="fareharbor"]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href))) {
    expect(href).toMatch(/^https:\/\/fareharbor\.com\/embeds\/book\/(alohapontoonrentals|doublefunwatersports-dockside|fishingboatsdestin)\//);
  }
});

test('phone links are tracked without the number', async ({ page }) => {
  await page.goto(A + '/contact/');
  await page.locator('a[href^="tel:"]').first().evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()));
  await page.locator('a[href^="tel:"]').first().click();
  const ev = (await events(page)).find((e) => e.name === 'phone_click');
  expect(ev).toBeTruthy();
  expect(JSON.stringify(ev)).not.toMatch(/850/);
});

test('planner: within limit offers handoff, over limit offers contact, fishing capacity unknown', async ({ page }) => {
  await page.goto(R + '/plan/');
  await page.getByLabel('People, including children *').fill('6');
  await page.getByRole('button', { name: 'Prepare my summary' }).click();
  await expect(page.locator('#summary')).toContainText('Within the published maximum of 12');
  await expect(page.getByRole('link', { name: /Continue to Aloha Pontoon Rentals booking/ })).toBeVisible();
  await page.getByLabel('People, including children *').fill('13');
  await expect(page.locator('#summary')).toContainText('larger than the published maximum');
  await expect(page.getByRole('link', { name: /Continue to/ })).toHaveCount(0);
  await page.locator('label').filter({ hasText: 'Fishing' }).click();
  await page.getByLabel('People, including children *').fill('3');
  await expect(page.locator('#summary')).toContainText('has not been published');
  await expect(page.getByRole('link', { name: 'Send an enquiry' })).toBeVisible();
  expect((await events(page)).map((e) => e.name)).toContain('planner_complete');
});

test('planner validates dates against Destin time', async ({ page }) => {
  await page.goto(A + '/plan/');
  await page.getByLabel('Preferred date (Destin time)').fill('2020-01-01');
  await page.getByLabel('People, including children *').fill('4');
  await page.getByRole('button', { name: 'Prepare my summary' }).click();
  await expect(page.getByText('Choose today or a future date')).toBeVisible();
  await expect(page.getByLabel('Preferred date (Destin time)')).toHaveAttribute('aria-invalid', 'true');
});

test('home quick planner hands off to the planner via GET', async ({ page }) => {
  await page.goto(R + '/');
  await page.locator('.quick select[name="service"]').selectOption('double-decker');
  await page.locator('.quick input[name="guests"]').fill('10');
  await page.locator('.quick button').click();
  await expect(page).toHaveURL(/\/plan\/\?.*service=double-decker/);
  await expect(page.locator('#summary')).toContainText('Within the published maximum of 14');
});

test('contact form: validation errors, then honest success after storage', async ({ page }) => {
  await page.goto(A + '/contact/');
  await page.waitForTimeout(2600); // minimum human fill time
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('.form-status--error')).toContainText('Please correct');
  await expect(page.locator('#contact-form').getByText('Enter your name.')).toBeVisible();
  await page.getByLabel('Name *').fill('Playwright Guest');
  await page.getByLabel('Email *').fill('guest@e2e.test');
  await page.getByLabel('Message *').fill('Is a driver available for 8 people?');
  await page.getByLabel(/I have read the/).check();
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'your message was received' })).toBeVisible();
  expect((await events(page)).map((e) => e.name)).toContain('inquiry_submit');
});

test('fleet filter, search and empty state', async ({ page }) => {
  await page.goto(R + '/fleet/');
  await page.getByLabel('Type').selectOption('fishing');
  await expect(page.locator('.cards--fleet > li:not([hidden])')).toHaveCount(1);
  await page.getByLabel('Type').selectOption('all');
  await page.getByLabel('Search').fill('zzzz');
  await expect(page.getByText('No options match.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('.cards--fleet > li:not([hidden])')).toHaveCount(3);
});

test('compare toggles columns and shows an empty state', async ({ page }) => {
  await page.goto(R + '/compare/');
  await expect(page.locator('[data-compare-col]:visible')).toHaveCount(3);
  await page.getByRole('checkbox', { name: 'Fishing' }).uncheck();
  await expect(page.locator('[data-compare-col]:visible')).toHaveCount(2);
  await page.getByRole('checkbox', { name: 'Pontoon' }).uncheck();
  await page.getByRole('checkbox', { name: 'Double-decker' }).uncheck();
  await expect(page.getByText('Nothing selected.')).toBeVisible();
});

test('site search works server-side', async ({ page }) => {
  await page.goto(A + '/search/?q=life+jackets');
  await expect(page.locator('[data-search-count]')).not.toHaveAttribute('data-search-count', '0');
  await page.getByLabel('Search all pages').fill('qqqqzz');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('No results for')).toBeVisible();
});

test('service gallery lightbox opens, navigates with keys and returns focus', async ({ page }) => {
  await page.goto(A + '/pontoon/');
  const first = page.locator('.gallery__thumb').first();
  await first.click();
  const dlg = page.locator('dialog.lightbox');
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText('1 / 4');
  await page.keyboard.press('ArrowRight');
  await expect(dlg).toContainText('2 / 4');
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  await expect(first).toBeFocused();
});

test('checklist persists in this browser and cost split computes', async ({ page }) => {
  await page.goto(A + '/guide/');
  await page.getByLabel('Water, snacks and sun protection').check();
  await expect(page.getByText('1 of 7 ready')).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 of 7 ready')).toBeVisible();
  await page.goto(A + '/rates/');
  await page.getByLabel('Quoted rental total (USD)').fill('400');
  await page.getByLabel('People sharing').fill('8');
  await expect(page.locator('.tool__result')).toContainText('$50.00');
});

test('FAQ accordions are native and keyboard operable', async ({ page }) => {
  await page.goto(R + '/faq/');
  const s = page.locator('.faq summary').first();
  await s.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.faq details').first()).toHaveAttribute('open', '');
});

test('map loads only on request', async ({ page }) => {
  await page.goto(A + '/arrival/');
  await expect(page.locator('.map iframe')).toHaveCount(0);
  await page.getByRole('button', { name: 'Load interactive map' }).click();
  await expect(page.locator('.map iframe')).toHaveCount(1);
});

test('cookie preferences: no analytics configured, honest dialog, no tracking cookies', async ({ page, context }) => {
  await page.goto(A + '/');
  await expect(page.locator('.consent')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cookie preferences' }).click();
  await expect(page.getByRole('dialog')).toContainText('no analytics or advertising tags');
  expect((await context.cookies()).filter((c) => c.name.startsWith('_ga'))).toHaveLength(0);
  expect(await page.locator('script[src*="googletagmanager"]').count()).toBe(0);
});

test('save experience persists locally', async ({ page }) => {
  await page.goto(R + '/fishing/');
  const save = page.locator('.booking .save');
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('.booking .save')).toHaveAttribute('aria-pressed', 'true');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('planner works via GET', async ({ page }) => {
    await page.goto(R + '/plan/?service=pontoon&guests=5&go=1');
    await expect(page.locator('#summary')).toContainText('Within the published maximum of 12');
  });
  test('contact form posts and redirects to a confirmation', async ({ page }) => {
    await page.goto(R + '/contact/');
    await page.getByLabel('Name *').fill('No JS Guest');
    await page.getByLabel('Email *').fill('nojs@e2e.test');
    await page.getByLabel('Message *').fill('Testing the form without JavaScript.');
    await page.getByLabel(/I have read the/).check();
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page).toHaveURL(/status=sent/);
    await expect(page.getByText('your message was received')).toBeVisible();
  });
  test('navigation menus are reachable', async ({ page }) => {
    await page.goto(A + '/');
    await page.locator('summary', { hasText: 'Plan your day' }).click();
    await expect(page.locator('.nav__menu a', { hasText: 'Crab Island' })).toBeVisible();
  });
});
