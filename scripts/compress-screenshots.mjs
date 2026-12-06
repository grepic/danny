// Converts Playwright PNG screenshots in docs/screenshots to JPEG (keeps the source archive small).
import sharp from 'sharp';
import { readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
const root = 'docs/screenshots';
for (const d of readdirSync(root)) for (const f of readdirSync(join(root, d))) if (f.endsWith('.png')) {
  const p = join(root, d, f);
  await sharp(p).jpeg({ quality: 78, mozjpeg: true }).toFile(p.replace(/\.png$/, '.jpg'));
  unlinkSync(p);
}
