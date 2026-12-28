#!/usr/bin/env node
/**
 * Compares the size hint of every photo (SIZES in packages/ui/src/components/Media.tsx) with the space it really gets.
 * Usage: node scripts/check-image-sizes.mjs http://localhost:3001 http://localhost:3002   (sites must show photos, e.g. demo data)
 */
import { chromium } from '@playwright/test';

const PAGES = ['/', '/fleet/', '/pontoon/', '/double-decker/', '/compare/', '/guide/', '/boat-and-dine/', '/gallery/'];
const WIDTHS = [320, 390, 600, 701, 768, 901, 1024, 1280, 1440, 1920, 2560];
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME_PATH, args: ['--no-sandbox'] });
let checked = 0;
const problems = [];
await Promise.all(process.argv.slice(2).flatMap((base) => PAGES.map(async (path) => {
  const page = await browser.newPage();
  if ((await page.goto(base + path)).status() === 200) {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const photos = await page.evaluate(() => {
        const ruler = document.body.appendChild(document.createElement('div'));
        ruler.style.cssText = 'position:fixed;visibility:hidden';
        const hint = (sizes) => {
          for (const part of sizes.split(/,(?![^(]*\))/).map((s) => s.trim())) {
            const m = /^(\([^)]*\))\s+(.*)$/.exec(part);
            if (m && !matchMedia(m[1]).matches) continue;
            ruler.style.width = m ? m[2] : part;
            return ruler.getBoundingClientRect().width;
          }
        };
        return [...document.images].filter((i) => i.sizes && i.offsetWidth).map((i) => ({
          place: `${i.closest('figure')?.className.replace(/media--photo|media\b/g, '').trim() || 'gallery'} #${[...document.images].indexOf(i)}`,
          need: Math.max(i.offsetWidth, i.offsetHeight * (i.getAttribute('width') / i.getAttribute('height'))), hint: hint(i.sizes),
        }));
      });
      for (const p of photos) {
        checked++;
        const r = p.hint / p.need;
        if (r < 0.97 || r > 1.45) problems.push(`${base}${path} ${width}px ${p.place}: needs ${Math.round(p.need)}, hint ${Math.round(p.hint)}`);
      }
    }
  }
  await page.close();
})));
await browser.close();
console.log(problems.join('\n'));
console.log(`${checked} photo places checked, ${problems.length} wrong`);
process.exit(problems.length || !checked ? 1 : 0);
