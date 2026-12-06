import { test } from '@playwright/test';
import { blockExternal } from './helpers';

const SHOTS: [string, string, string][] = [
  ['aloha', 'http://localhost:4001', '/'],
  ['aloha', 'http://localhost:4001', '/pontoon/'],
  ['aloha', 'http://localhost:4001', '/plan/?service=pontoon&guests=6&go=1'],
  ['aloha', 'http://localhost:4001', '/contact/'],
  ['rent-boats', 'http://localhost:4002', '/'],
  ['rent-boats', 'http://localhost:4002', '/fleet/'],
  ['rent-boats', 'http://localhost:4002', '/double-decker/'],
  ['rent-boats', 'http://localhost:4002', '/compare/'],
];

for (const [brand, base, path] of SHOTS) {
  test(`screenshot ${brand} ${path}`, async ({ page }, info) => {
    await blockExternal(page);
    await page.goto(base + path);
    await page.evaluate(() => document.fonts.ready);
    const name = `${brand}-${path.replace(/\?.*$/, '').replace(/\//g, '') || 'home'}`;
    await page.screenshot({ path: `docs/screenshots/${info.project.name}/${name}.png`, fullPage: info.project.name === 'desktop' });
    if (info.project.name !== 'desktop') await page.screenshot({ path: `docs/screenshots/${info.project.name}/${name}-full.png`, fullPage: true });
  });
}
