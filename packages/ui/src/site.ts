import 'server-only';
import { cache } from 'react';
import { cookies, draftMode } from 'next/headers';
import { getRuntimeConfig, resolveSite, type BrandId, type ResolvedSite, type RuntimeConfig } from '@destin/core';
import { getDraftOverrides, getPublishedOverrides, hasDatabase, publicGallery, publicSlotMedia, type PublicMedia } from '@destin/db';

export interface SiteData extends ResolvedSite {
  cfg: RuntimeConfig;
  preview: boolean;
  media: Record<string, PublicMedia>;
  dataSource: 'database' | 'seed' | 'seed-fallback';
}

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<[T, boolean]> {
  try {
    return [await fn(), true];
  } catch (e) {
    // Never leak DB errors to visitors; log a redacted line for operators.
    console.error('[site-data] database unavailable, falling back to seed content:', (e as Error).message.split('\n')[0]);
    return [fallback, false];
  }
}

/** Per-request site data: seed content merged with published (or, in draft mode, draft) overrides. */
export const getSiteData = cache(async (brand: BrandId): Promise<SiteData> => {
  const cfg = getRuntimeConfig(brand);
  const preview = (await draftMode()).isEnabled;
  if (!hasDatabase()) return { ...resolveSite(brand), cfg, preview: false, media: {}, dataSource: 'seed' };
  const [overrides, ok1] = await safe(() => (preview ? getDraftOverrides(brand) : getPublishedOverrides(brand)), {});
  const [media, ok2] = await safe(() => publicSlotMedia(brand), {});
  return { ...resolveSite(brand, overrides), cfg, preview, media, dataSource: ok1 && ok2 ? 'database' : 'seed-fallback' };
});

export const getGallery = cache(async (brand: BrandId): Promise<PublicMedia[]> => {
  if (!hasDatabase()) return [];
  return (await safe(() => publicGallery(brand), []))[0];
});

export async function getConsentCookie(): Promise<string | undefined> {
  return (await cookies()).get('destin_consent')?.value;
}
