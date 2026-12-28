import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { RESPONSIVE_WIDTHS, sniffImageType, ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from '@destin/core';
import { sha256 } from './crypto.ts';

export function storageRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.env.MEDIA_STORAGE_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), '.media-storage'));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const VARIANT = /^w(480|720|960|1280|1600)\.(webp|avif|jpg)$/;

export interface Variant {
  file: string;
  width: number;
  height: number;
  format: 'webp' | 'avif' | 'jpg';
  bytes: number;
}

export interface ProcessedUpload {
  mime: string;
  ext: string;
  width: number;
  height: number;
  bytes: number;
  sha256: string;
  variants: Variant[];
}

/**
 * Validate (magic bytes, size, decodable, dimensions) and store an original plus
 * responsive WebP/AVIF/JPEG variants. Variants are stripped of EXIF/GPS metadata.
 * The original is preserved unmodified but is never served publicly.
 */
export async function processUpload(brand: string, assetId: string, data: Buffer): Promise<ProcessedUpload> {
  if (!UUID.test(assetId)) throw new Error('Invalid asset id');
  if (data.length > MAX_UPLOAD_BYTES) throw new Error('File too large (max 15 MB)');
  const mime = sniffImageType(data);
  if (!mime) throw new Error('Only JPEG, PNG or WebP images are accepted');
  const meta = await sharp(data, { limitInputPixels: 80_000_000 }).metadata();
  if (!meta.width || !meta.height) throw new Error('Image could not be decoded');
  if (meta.width < 800) throw new Error('Image must be at least 800 px wide');
  const dir = path.join(/*turbopackIgnore: true*/ storageRoot(), brand, assetId);
  await mkdir(dir, { recursive: true });
  const ext = ALLOWED_UPLOAD_TYPES[mime];
  await writeFile(path.join(/*turbopackIgnore: true*/ dir, `original.${ext}`), data, { mode: 0o600 });
  const variants: Variant[] = [];
  for (const w of RESPONSIVE_WIDTHS) {
    if (w > meta.width && w !== RESPONSIVE_WIDTHS[0]) continue;
    const base = sharp(data).rotate().resize({ width: Math.min(w, meta.width), withoutEnlargement: true });
    for (const format of ['avif', 'webp', 'jpg'] as const) {
      const pipeline = format === 'avif' ? base.clone().avif({ quality: 55 }) : format === 'webp' ? base.clone().webp({ quality: 78 }) : base.clone().jpeg({ quality: 80, mozjpeg: true });
      const { data: out, info } = await pipeline.toBuffer({ resolveWithObject: true });
      const file = `w${w}.${format}`;
      await writeFile(path.join(/*turbopackIgnore: true*/ dir, file), out);
      variants.push({ file, width: info.width, height: info.height, format, bytes: info.size });
    }
  }
  return { mime, ext, width: meta.width, height: meta.height, bytes: data.length, sha256: sha256(data), variants };
}

export async function readVariant(brand: string, assetId: string, file: string): Promise<Buffer | null> {
  if (!UUID.test(assetId) || !VARIANT.test(file) || !['aloha', 'rent-boats'].includes(brand)) return null;
  try {
    return await readFile(path.join(/*turbopackIgnore: true*/ storageRoot(), brand, assetId, file));
  } catch {
    return null;
  }
}

export async function deleteAssetFiles(brand: string, assetId: string): Promise<void> {
  if (!UUID.test(assetId)) return;
  await rm(path.join(/*turbopackIgnore: true*/ storageRoot(), brand, assetId), { recursive: true, force: true });
}
