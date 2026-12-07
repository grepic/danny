import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { totpCode } from '../packages/db/src/crypto.ts';

const ADMIN = 'http://localhost:4010';
test.describe.configure({ mode: 'serial' });

async function login(page: Page, email: string, password: string) {
  await page.goto(ADMIN + '/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function enrolMfa(page: Page) {
  await expect(page).toHaveURL(/\/account\/mfa/);
  await page.getByRole('button', { name: 'Generate my secret' }).click();
  const secret = (await page.locator('code').first().innerText()).replace(/\s/g, '');
  await page.getByLabel('Code from the app').fill(totpCode(secret));
  await page.getByRole('button', { name: 'Enable' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  return secret;
}

test('admin requires authentication', async ({ page }) => {
  await page.goto(ADMIN + '/content');
  await expect(page).toHaveURL(/\/login/);
  await login(page, 'owner@e2e.test', 'wrong-password-123');
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
});

test('owner: MFA enrolment, release gate, draft → publish → live on site', async ({ page, browser }) => {
  await login(page, 'owner@e2e.test', 'E2E-owner-password-123');
  const secret = await enrolMfa(page);
  await expect(page.getByText('BLOCKED')).toBeVisible();

  // Second login requires the TOTP code
  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await login(p2, 'owner@e2e.test', 'E2E-owner-password-123');
  await expect(p2).toHaveURL(/\/login\/mfa/);
  await p2.getByLabel(/6-digit code/).fill(totpCode(secret));
  await p2.getByRole('button', { name: 'Verify' }).click();
  await expect(p2.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await ctx2.close();

  await page.goto(ADMIN + '/content?brand=aloha&group=SEO%20metadata');
  const card = page.locator('.card', { hasText: 'page.aloha.faq.title' });
  await card.getByLabel('Value').fill('Pontoon FAQ — Updated by E2E | Aloha');
  await card.getByRole('button', { name: 'Save draft' }).click();
  await expect(card.getByText('Draft saved')).toBeVisible();
  // invalid value is rejected server-side
  const desc = page.locator('.card', { hasText: 'page.aloha.faq.description' });
  await desc.getByLabel('Value').fill('too short');
  await desc.getByRole('button', { name: 'Save draft' }).click();
  await expect(desc.locator('.msg--err')).toBeVisible();

  // Not live before publishing
  let r = await page.request.get('http://localhost:4001/faq/');
  expect(await r.text()).not.toContain('Updated by E2E');
  await page.reload();
  await page.locator('.card', { hasText: 'page.aloha.faq.title' }).getByRole('button', { name: 'Publish' }).click();
  await expect(page.locator('.card', { hasText: 'page.aloha.faq.title' }).getByRole('button', { name: 'Revert to seed' })).toBeVisible();
  r = await page.request.get('http://localhost:4001/faq/');
  expect(await r.text()).toContain('<title>Pontoon FAQ — Updated by E2E | Aloha</title>');
  // Media pipeline with a synthetic test fixture (test database only; never a site image)
  const img = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#2d6f73' } }).jpeg().toBuffer();
  await page.goto(ADMIN + '/media?brand=aloha');
  await page.locator('input[type=file]').setInputFiles({ name: 'e2e-fixture.jpg', mimeType: 'image/jpeg', buffer: img });
  await page.getByLabel('Photographer / credit').fill('E2E fixture');
  await page.getByLabel('Source & permission (who supplied it)').fill('Automated test fixture');
  await page.getByLabel('Alt text (describe what is visible)').fill('Test fixture: solid teal rectangle');
  await page.getByRole('button', { name: 'Upload' }).click();
  await expect(page.getByText(/Confirm the photo shows/)).toBeVisible();
  // React resets the form after an action: fill it again with the attestation ticked
  await page.locator('input[type=file]').setInputFiles({ name: 'e2e-fixture.jpg', mimeType: 'image/jpeg', buffer: img });
  await page.getByLabel('Photographer / credit').fill('E2E fixture');
  await page.getByLabel('Source & permission (who supplied it)').fill('Automated test fixture');
  await page.getByLabel('Alt text (describe what is visible)').fill('Test fixture: solid teal rectangle');
  await page.getByLabel(/I confirm this is an original photo/).check();
  await page.getByRole('button', { name: 'Upload' }).click();
  await expect(page.getByText(/Uploaded\. Rights approval/)).toBeVisible();
  await page.reload();
  const asset = page.locator('.card', { hasText: 'e2e-fixture.jpg' });
  await asset.getByLabel(/Rights evidence/).fill('E2E: synthetic image');
  await asset.getByLabel('Status').selectOption('approved');
  await asset.getByRole('button', { name: 'Update rights' }).click();
  await expect(asset.getByText('Marked approved')).toBeVisible();
  await page.reload();
  const row = page.locator('tr', { hasText: 'aloha/index/01' });
  await row.locator('select').selectOption({ label: 'e2e-fixture.jpg' });
  await row.getByRole('button', { name: 'Set' }).click();
  await expect(row.getByText('Slot updated')).toBeVisible();
  const home = await (await page.request.get('http://localhost:4001/')).text();
  const m = home.match(/\/media\/([0-9a-f-]{36})\/w960\.jpg/);
  expect(m).toBeTruthy();
  const v = await page.request.get(`http://localhost:4001${m![0]}`);
  expect(v.status()).toBe(200);
  expect(v.headers()['content-type']).toBe('image/jpeg');
  // unknown asset ids are not served
  expect((await page.request.get('http://localhost:4001/media/00000000-0000-0000-0000-000000000000/w960.jpg')).status()).toBe(404);
  await pricingFlow(page);
});

async function pricingFlow(page: Page) {
  const date = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  await page.goto(ADMIN + '/pricing?brand=aloha');
  const sec = page.locator('section.card', { has: page.getByRole('heading', { name: 'pontoon', exact: true }) });
  const set = async (name: string, value: string) => sec.locator(`[name="${name}"]`).fill(value);
  await sec.locator('select[name="status"]').selectOption('approved');
  await set('source', 'E2E fixture — not a real price list');
  await set('validThrough', '2099-12-31');
  await set('note', 'E2E fixture note.');
  await set('s0_name', 'Peak'); await set('s0_start', '05-15'); await set('s0_end', '09-05');
  await set('s1_name', 'Off-season'); await set('s1_start', '09-01'); await set('s1_end', '05-14'); // overlaps on purpose
  await set('h0_name', 'E2E Holiday'); await set('h0_start', date);
  await set('o0_label', '4 hours');
  await set('p0_0_wd', '400'); await set('p0_0_we', '$500'); await set('p0_0_hol', '600');
  await set('p0_1_wd', '200'); await set('p0_1_we', '250'); await set('p0_1_hol', '600');
  await set('o1_label', '8 hours'); await set('p1_0_wd', '700'); await set('p1_1_wd', '350');
  await sec.getByRole('button', { name: 'Save draft' }).click();
  await expect(sec.locator('.msg--err')).toContainText(/overlap/i);
  await set('s1_start', '09-06');
  await sec.getByRole('button', { name: 'Save draft' }).click();
  await expect(sec.getByText(/Draft saved/)).toBeVisible();

  // not public until published
  expect(await (await page.request.get('http://localhost:4001/rates/')).text()).not.toContain('Seasonal, weekend and holiday rates');
  await page.reload();
  await sec.getByRole('button', { name: 'Publish draft' }).click();
  await expect(sec.getByText('live on site')).toBeVisible();

  const rates = await (await page.request.get('http://localhost:4001/rates/')).text();
  expect(rates).toContain('Seasonal, weekend and holiday rates');
  expect(rates).toContain('E2E fixture note.');
  expect(rates).toContain('$700');
  expect(await (await page.request.get('http://localhost:4001/pontoon/')).text()).toContain('Indicative rates from $200');

  // public rates table is accessible; planner gives the holiday rate for the chosen date
  const pub = await page.context().newPage();
  await pub.goto('http://localhost:4001/rates/');
  await expect(pub.getByRole('table')).toBeVisible();
  const ax = await new AxeBuilder({ page: pub }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(ax.violations.map((v) => v.id)).toEqual([]);
  await pub.goto(`http://localhost:4001/plan/?service=pontoon&date=${date}&guests=4&go=1`);
  const box = pub.locator('.planner__rate');
  await expect(box).toContainText('E2E Holiday');
  await expect(box).toContainText('4 hours: $600');
  await expect(box).toContainText('8 hours: ask the operator');
  await pub.emulateMedia({ reducedMotion: 'reduce' });
  const ax2 = await new AxeBuilder({ page: pub }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(ax2.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`)).toEqual([]);
  await pub.close();
}


test('viewer role is read-only', async ({ page }) => {
  await login(page, 'viewer@e2e.test', 'E2E-viewer-password-123');
  await enrolMfa(page);
  // viewer RBAC: content read-only, media forbidden
  await page.goto(ADMIN + '/content?brand=aloha');
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);
  await page.goto(ADMIN + '/pricing?brand=aloha');
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);
  await page.goto(ADMIN + '/media');
  await expect(page).toHaveURL(/denied=1/);
  await page.goto(ADMIN + '/users');
  await expect(page).toHaveURL(/denied=1/);
});
