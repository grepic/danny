import slots from './media-slots.json' with { type: 'json' };
import type { BrandId, MediaSlot } from './types.ts';

export const mediaSlots = slots as MediaSlot[];

export function slotsFor(brand: BrandId): MediaSlot[] {
  return mediaSlots.filter((s) => s.brand === brand);
}

export function getSlot(id: string): MediaSlot | undefined {
  return mediaSlots.find((s) => s.slot === id);
}

export const MEDIA_RIGHTS_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type MediaRightsStatus = (typeof MEDIA_RIGHTS_STATUSES)[number];

export const ALLOWED_UPLOAD_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const RESPONSIVE_WIDTHS = [480, 720, 960, 1280, 1600] as const;

/** Detect image type from magic bytes — never trust the client-provided MIME type. */
export function sniffImageType(buf: Uint8Array): keyof typeof ALLOWED_UPLOAD_TYPES | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.length >= 12 && String.fromCharCode(...buf.slice(0, 4)) === 'RIFF' && String.fromCharCode(...buf.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

import photoSources from './photo-sources.json' with { type: 'json' };
/** Shortlist of publicly visible photos to REQUEST from owners (not to download/reuse without permission). */
export const photoSourceShortlist = photoSources as { brand: string; category: string; title: string; source_url: string; status: string; reuse: string }[];
