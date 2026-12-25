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
  test.slow();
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
  await pageTextFlow(page);
  await siteFlow(page);
});

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function axe(page: Page) {
  await expect(page).toHaveTitle(/.+/); // Next re-renders <head> after an action
  const ax = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(ax.violations.map((v) => `${v.id}: ${v.nodes[0]!.target.join(' ')}`)).toEqual([]);
}
async function save(page: Page) {
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Draft saved. It is not public yet.')).toBeVisible();
}
async function publish(page: Page) {
  await save(page);
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText(/^Published\./)).toBeVisible();
}

/** New page, section order, menu, labels and comparison — each checked on the public site, then put back. */
async function siteFlow(page: Page) {
  const A = 'http://localhost:4001';
  const html = async (path: string) => (await page.request.get(A + path)).text();
  page.on('dialog', (d) => void d.accept());

  await page.goto(ADMIN + '/pages?brand=aloha');
  await page.getByLabel('Page name').fill('Dolphin tours');
  await page.getByLabel('Address').fill('faq');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('This address already belongs to a page.')).toBeVisible();
  await page.getByLabel('Address').fill('e2e-dolphins');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dolphin tours');
  await page.getByLabel('SEO title').fill('Dolphin tours in Destin by E2E');
  await page.getByLabel('Meta description').fill('A test page created in the admin by the end-to-end test, then deleted.');
  await page.getByLabel('Main heading (H1)').fill('Dolphins by E2E');
  await page.getByLabel('Button text (optional)').fill('See the boats');
  await page.getByLabel('Button opens page').selectOption('/fleet/');
  for (const [type, heading] of [['local', 'First block'], ['prose', 'Second block']] as const) {
    await page.getByLabel('New section').selectOption(type);
    await page.getByRole('button', { name: '+ Add section' }).click();
    const s = page.locator('section.card', { has: page.getByRole('heading', { name: type === 'local' ? /: Text block/ : /: Text with paragraphs/ }) });
    await s.getByLabel('Heading', { exact: true }).fill(heading);
    await s.getByRole('textbox', { name: 'Text', exact: true }).fill(`Body of ${heading}`);
  }
  await page.getByRole('button', { name: 'Move section 2 up' }).click();
  await save(page);
  await axe(page);
  expect((await page.request.get(A + '/e2e-dolphins/')).status()).toBe(404);
  const [pre] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: /Preview on site/ }).click()]);
  await expect(pre.getByRole('heading', { level: 1 })).toHaveText('Dolphins by E2E');
  await axe(pre);
  await pre.goto(A + '/api/draft/?disable=1');
  await pre.close();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Published. The page is live.')).toBeVisible();
  let out = await html('/e2e-dolphins/');
  expect(out.indexOf('Second block</h2>')).toBeGreaterThan(0);
  expect(out.indexOf('Second block</h2>')).toBeLessThan(out.indexOf('First block</h2>'));
  expect(out).toContain('rel="canonical" href="http://localhost:4001/e2e-dolphins/"');

  await page.goto(ADMIN + '/site?brand=aloha&tab=menu');
  await page.getByRole('button', { name: '+ Add direct link' }).click();
  const link = page.getByRole('group', { name: 'Direct link 2' });
  await link.getByLabel('Link text').fill('Dolphins!');
  await link.getByLabel('Opens page').selectOption('/e2e-dolphins/');
  await publish(page);
  await axe(page);
  expect(await html('/')).toContain('Dolphins!</a>');

  await page.goto(ADMIN + '/site?brand=aloha&tab=labels');
  const group = (name: string) => page.locator('details', { has: page.getByRole('heading', { name, exact: true }) });
  await group('Booking panel').locator('summary').click();
  await group('Booking panel').getByLabel('Call button').fill('Ring us');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.msg--err')).toContainText('Keep {phone} in the text');
  await group('Booking panel').getByLabel('Call button').fill('Ring {phone}');
  await group('Contact form').locator('summary').click();
  await group('Contact form').getByLabel('Send button', { exact: true }).fill('Send it by E2E');
  await publish(page);
  await axe(page);
  expect(await html('/pontoon/')).toContain('>Ring 850-269-3333<');
  expect(await html('/contact/')).toContain('>Send it by E2E<');
  await page.getByRole('button', { name: 'Restore original version' }).click();
  await expect(page.getByText('Original version restored.')).toBeVisible();

  await page.goto(ADMIN + '/site?brand=aloha&tab=compare');
  await page.getByRole('button', { name: 'Move row 5 up' }).click();
  await page.getByLabel('Column 1 heading').fill('Quick E2E trip');
  await publish(page);
  await axe(page);
  out = await html('/compare/');
  expect(out).toContain('Quick E2E trip</h2>');
  expect(out.indexOf('<dt>Booking</dt>')).toBeLessThan(out.indexOf('<dt>Price</dt>'));
  await page.getByRole('button', { name: 'Restore original version' }).click();
  await expect(page.getByText('Original version restored.')).toBeVisible();

  // Deleting the page also takes it out of the menu
  await page.goto(ADMIN + '/pages?brand=aloha&page=e2e-dolphins');
  await page.getByText('Delete this page').click();
  await page.getByRole('button', { name: 'Delete page' }).click();
  await expect(page.getByText('Page deleted.')).toBeVisible();
  expect((await page.request.get(A + '/e2e-dolphins/')).status()).toBe(404);
  expect(await html('/')).not.toContain('Dolphins!');
  await page.goto(ADMIN + '/site?brand=aloha&tab=menu');
  await page.getByRole('button', { name: 'Restore original version' }).click();
  await expect(page.getByText('Original version restored.')).toBeVisible();

  // Home page: order and visibility of the fixed parts, removing a section
  await page.goto(ADMIN + '/pages?brand=aloha&page=home');
  await page.getByRole('button', { name: 'Move part 3 up' }).click();
  await page.getByRole('checkbox', { name: 'Crab Island story' }).uncheck();
  await page.getByRole('button', { name: 'Remove section 1' }).click();
  await publish(page);
  out = await html('/');
  expect(out.indexOf('id="h-dine"')).toBeLessThan(out.indexOf('id="h-day"'));
  expect(out).not.toContain('id="h-slow"');
  await page.getByRole('button', { name: 'Restore original texts' }).click();
  await expect(page.getByText('Original texts restored.')).toBeVisible();
  expect(await html('/')).toContain('id="h-slow"');
}

async function pageTextFlow(page: Page) {
  const FAQ = 'http://localhost:4001/faq/';
  const html = async (url: string) => (await page.request.get(url)).text();
  await page.goto(ADMIN + '/pages?brand=aloha');
  await page.getByRole('link', { name: 'FAQ', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save draft' })).toBeDisabled();

  await page.getByLabel('Main heading (H1)').fill('');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.msg--err')).toContainText('Main heading: Required');
  await page.getByLabel('Main heading (H1)').fill('Pontoon answers by E2E');
  const faq = page.locator('section.card', { has: page.getByRole('heading', { name: /Questions & answers/ }) }).first();
  await faq.getByRole('button', { name: '+ Add question' }).click();
  const added = faq.getByRole('group').last();
  await added.getByRole('textbox', { name: 'Question' }).fill('Can <b>E2E</b> ask a question?');
  await added.getByRole('textbox', { name: 'Answer' }).fill('First line\nSecond line');
  await faq.getByRole('button', { name: /^Move question \d+ up$/ }).last().click();
  await expect(page.getByRole('link', { name: /Preview on site/ })).toHaveCount(0); // only after saving
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Draft saved. It is not public yet.')).toBeVisible();
  await expect(page).toHaveTitle('Destin admin'); // Next re-renders <head> after the action
  const ax = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(ax.violations.map((v) => `${v.id}: ${v.nodes[0]!.target.join(' ')}`)).toEqual([]);

  // draft: visible in preview, not in public
  expect(await html(FAQ)).not.toContain('Pontoon answers by E2E');
  const [preview] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: /Preview on site/ }).click()]);
  await expect(preview).toHaveURL(FAQ);
  await expect(preview.getByRole('heading', { level: 1 })).toHaveText('Pontoon answers by E2E');
  await preview.goto('http://localhost:4001/api/draft/?disable=1');
  await preview.close();

  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Published. The page is live.')).toBeVisible();
  const live = await html(FAQ);
  expect(live).toContain('Pontoon answers by E2E</h1>');
  expect(live).toContain('Can &lt;b&gt;E2E&lt;/b&gt; ask a question?'); // escaped, never HTML
  expect(live).toContain('First line<br/>Second line');
  expect(await html('http://localhost:4001/search/?q=answers+by+E2E')).toContain('Pontoon answers by E2E');

  await page.getByRole('button', { name: 'Restore original texts' }).click();
  await expect(page.getByText('Original texts restored.')).toBeVisible();
  expect(await html(FAQ)).not.toContain('E2E');
  await expect(page.getByLabel('Main heading (H1)')).not.toHaveValue(/E2E/);

  // home page: texts that belong to the layout
  await page.goto(ADMIN + '/pages?brand=rent-boats&page=home');
  await page.getByLabel(/Large slogan/).fill('Hello *E2E sea.*');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Draft saved. It is not public yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Published. The page is live.')).toBeVisible();
  expect(await html('http://localhost:4002/')).toContain('Hello <em>E2E sea.</em>');
  await page.getByRole('button', { name: 'Restore original texts' }).click();
  await expect(page.getByText('Original texts restored.')).toBeVisible();
}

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
  await page.goto(ADMIN + '/pages?brand=aloha&page=faq');
  await expect(page.getByLabel('Main heading (H1)')).toBeDisabled();
  await expect(page.getByRole('button', { name: /Save draft|Publish|Restore/ })).toHaveCount(0);
  for (const tab of ['menu', 'labels', 'compare']) {
    await page.goto(ADMIN + '/site?brand=aloha&tab=' + tab);
    await expect(page.getByRole('heading', { name: 'Menu & labels' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Save draft|Publish|Restore/ })).toHaveCount(0);
  }
  await page.goto(ADMIN + '/pages?brand=aloha');
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
  await page.goto(ADMIN + '/pricing?brand=aloha');
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);
  await page.goto(ADMIN + '/media');
  await expect(page).toHaveURL(/denied=1/);
  await page.goto(ADMIN + '/users');
  await expect(page).toHaveURL(/denied=1/);
});

test('forgotten password: one-time e-mail link', async ({ page }) => {
  await page.goto(ADMIN + '/login');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  const answer = /If an account with this address exists/;
  await page.getByLabel('Email').fill('nobody@e2e.test');
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByText(answer)).toBeVisible();
  await axe(page);
  await page.reload();
  await page.getByLabel('Email').fill('editor@e2e.test');
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByText(answer)).toBeVisible();

  process.env.DATABASE_URL = process.env.E2E_DATABASE_URL;
  const db = await import('../packages/db/src/index.ts');
  const mails = async () => (await db.listOutbox(20)).filter((m) => m.subject === db.RESET_SUBJECT);
  await expect.poll(async () => (await mails()).length).toBe(1); // nothing for the unknown address
  const mail = (await mails())[0]!;
  expect(mail.recipient).toBe('editor@e2e.test');
  const link = mail.body.match(/http:\/\/localhost:4010\/login\/reset\?token=\S+/)![0];
  await db.closePool();

  await page.goto(link);
  await axe(page);
  await page.getByLabel('New password (min 12)').fill('Brand-new-password-1');
  await page.getByLabel('Confirm').fill('different');
  await page.getByRole('button', { name: 'Set the password' }).click();
  await expect(page.getByText('Passwords do not match.')).toBeVisible();
  await page.getByLabel('New password (min 12)').fill('Brand-new-password-1');
  await page.getByLabel('Confirm').fill('Brand-new-password-1');
  await page.getByRole('button', { name: 'Set the password' }).click();
  await expect(page.getByText('Your new password is set.')).toBeVisible();
  await page.goto(link);
  await expect(page.getByText('This link has expired or was already used.')).toBeVisible();
  await login(page, 'editor@e2e.test', 'E2E-editor-password-123');
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
  await login(page, 'editor@e2e.test', 'Brand-new-password-1');
  await expect(page).toHaveURL(/\/account\/mfa/); // two-step verification still applies
});
