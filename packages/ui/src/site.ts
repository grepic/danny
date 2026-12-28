import 'server-only';
import { cache } from 'react';
import { draftMode } from 'next/headers';
import { getRuntimeConfig, resolveSite, withPublishedDates, type BrandId, type ResolvedSite, type RuntimeConfig } from '@destin/core';
import { getDraftOverrides, getPublishedDates, getPublishedOverrides, hasDatabase, publicGallery, publicSlotMedia, type PublicMedia } from '@destin/db';
import { recallSnapshot, rememberSnapshot, type Snapshot } from './snapshot.ts';

export interface SiteData extends ResolvedSite {
  cfg: RuntimeConfig;
  preview: boolean;
  media: Record<string, PublicMedia>;
  gallery: PublicMedia[];
  /** 'snapshot' = database unavailable, last published copy; 'seed-fallback' = no copy either, built-in content. */
  dataSource: 'database' | 'seed' | 'snapshot' | 'seed-fallback';
}

const EMPTY: Snapshot = { overrides: {}, dates: {}, media: {}, gallery: [] };

/** Per-request site data: seed content merged with published (or, in draft mode, draft) overrides. */
export const getSiteData = cache(async (brand: BrandId): Promise<SiteData> => {
  const cfg = getRuntimeConfig(brand);
  const build = (s: Snapshot, dataSource: SiteData['dataSource'], preview = false): SiteData => {
    const site = resolveSite(brand, s.overrides);
    // A gallery without photos has nothing to offer in search results.
    const pages = withPublishedDates(brand, site.pages, s.dates).map((p) => (p.kind === 'gallery' && !s.gallery.length ? { ...p, indexing: 'utility' as const } : p));
    return { ...site, pages, cfg, preview, media: s.media, gallery: s.gallery, dataSource };
  };
  if (!hasDatabase()) return build(EMPTY, 'seed');
  const preview = (await draftMode()).isEnabled;
  try {
    const [overrides, dates, media, gallery] = await Promise.all([preview ? getDraftOverrides(brand) : getPublishedOverrides(brand), getPublishedDates(brand), publicSlotMedia(brand), publicGallery(brand)]);
    const s: Snapshot = { overrides, dates, media, gallery };
    if (!preview) await rememberSnapshot(brand, s);
    return build(s, 'database', preview);
  } catch (e) {
    // Never leak DB errors to visitors; log a redacted line for operators. /healthz/ reports the outage to monitoring.
    const s = await recallSnapshot(brand);
    console.error(`[site-data] database unavailable, showing ${s ? 'the last published copy' : 'built-in content'}:`, (e as Error).message.split('\n')[0]);
    return s ? build(s, 'snapshot') : build(EMPTY, 'seed-fallback');
  }
});
