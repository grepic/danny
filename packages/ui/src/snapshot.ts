import 'server-only';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BrandId } from '@destin/core';
import { storageRoot, type PublicMedia } from '@destin/db';

/**
 * The last published state of a site, used while the database is unavailable, so visitors never see the built-in
 * (older) phone, prices or texts instead. Kept in memory and in the media folder, where it survives a restart.
 */
export interface Snapshot {
  overrides: Record<string, unknown>;
  dates: Record<string, string>;
  media: Record<string, PublicMedia>;
  gallery: PublicMedia[];
}

const latest = new Map<BrandId, string>();
const fileOf = (brand: BrandId) => join(/*turbopackIgnore: true*/ storageRoot(), `.last-published-${brand}.json`);

export async function rememberSnapshot(brand: BrandId, s: Snapshot): Promise<void> {
  const json = JSON.stringify(s);
  if (latest.get(brand) === json) return;
  latest.set(brand, json);
  try {
    const file = fileOf(brand);
    const tmp = `${file}.${process.pid}.tmp`;
    await mkdir(/*turbopackIgnore: true*/ storageRoot(), { recursive: true });
    await writeFile(tmp, json, { mode: 0o600 });
    await rename(tmp, file);
  } catch (e) {
    console.warn('[site-data] last published copy is kept in memory only:', (e as Error).message);
  }
}

export async function recallSnapshot(brand: BrandId): Promise<Snapshot | null> {
  try {
    const json = latest.get(brand) ?? (await readFile(fileOf(brand), 'utf8'));
    latest.set(brand, json);
    return JSON.parse(json) as Snapshot;
  } catch {
    return null;
  }
}

/** Whether a photo was public when the database was last reachable. */
export async function wasPublicAsset(brand: BrandId, id: string): Promise<boolean> {
  const s = await recallSnapshot(brand);
  return Boolean(s && [...Object.values(s.media), ...s.gallery].some((m) => m.id === id));
}
