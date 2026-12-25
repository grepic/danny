#!/usr/bin/env node
/**
 * Builds the stylesheet and the script of one public site: node build-assets.mjs aloha|rent-boats
 * Output: apps/<site>/public/assets/build/ — file names contain a hash of the content, so browsers may keep them for a year.
 */
import { mkdirSync, readdirSync, statSync, utimesSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const app = process.argv[2];
if (!['aloha', 'rent-boats'].includes(app)) throw new Error('Usage: build-assets.mjs aloha|rent-boats');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = join(root, 'apps', app, 'public/assets/build');
mkdirSync(out, { recursive: true });

const { metafile } = await build({
  entryPoints: { site: join(root, 'packages/ui/src/browser/main.ts'), style: join(root, 'apps', app, 'app/site.css') },
  outdir: out,
  entryNames: '[name]-[hash]',
  assetNames: '[name]-[hash]',
  loader: { '.woff2': 'file' },
  external: ['/assets/*'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2022', 'chrome109', 'firefox115', 'safari16.4'],
  metafile: true,
  logLevel: 'warning',
});

const files = Object.keys(metafile.outputs).map((f) => basename(f));
const one = (re) => files.find((f) => re.test(f)) ?? (() => { throw new Error(`missing ${re}`); })();
writeFileSync(join(out, 'manifest.json'), JSON.stringify({
  js: one(/^site-.*\.js$/),
  css: one(/^style-.*\.css$/),
  /** Loaded early: the fonts nearly every page needs at once. Other alphabets load only when a text uses them. */
  fonts: files.filter((f) => /-latin-wght-normal-.*\.woff2$/.test(f)).sort(),
}, null, 2));

// Cached pages may still ask for the previous build, so older files stay for 30 days.
const now = Date.now();
for (const f of readdirSync(out)) {
  const p = join(out, f);
  if (files.includes(f)) utimesSync(p, new Date(), new Date());
  else if (f !== 'manifest.json' && now - statSync(p).mtimeMs > 30 * 86_400_000) unlinkSync(p);
}
