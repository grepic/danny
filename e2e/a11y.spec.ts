import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { BRANDS, blockExternal, routes } from './helpers';

for (const b of BRANDS) {
  for (const path of routes(b.id)) {
    test(`${b.id} ${path} has no automatically detectable WCAG 2.2 AA violations`, async ({ page }) => {
      await blockExternal(page);
      await page.emulateMedia({ reducedMotion: 'reduce' }); // avoid sampling mid fade-in
      await page.goto(b.base + path);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const summary = r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
      expect(summary).toEqual([]);
    });
  }
}
