import { getSlot } from '@destin/core';
import type { PublicMedia } from '@destin/db';

const LABELS: Record<string, string> = {
  aloha: 'Aloha pontoon',
  crab: 'Crab Island',
  harbor: 'Destin Harbor departure point',
  dining: 'Marina Cafe',
  double: 'Double Fun slide boat',
  fishing: 'Black Diamond charter',
  rent: 'Rent Boats Destin',
};

/** Topographic contour pattern used for clearly labelled, non-photographic placeholders. */
function Contours({ seed }: { seed: number }) {
  const rings = Array.from({ length: 11 }, (_, i) => i);
  const cx = 60 + (seed % 5) * 9;
  const cy = 40 + (seed % 3) * 11;
  return (
    <svg className="contours" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {rings.map((i) => (
        <ellipse key={i} cx={cx} cy={cy} rx={6 + i * 9} ry={3.5 + i * 6} transform={`rotate(-17 ${cx} ${cy})`} fill="none" stroke="currentColor" strokeWidth="0.35" />
      ))}
    </svg>
  );
}

/**
 * Width each photo needs in its place, so the browser picks a file that is sharp but not larger than necessary. A photo
 * that is cropped to a taller frame needs more than the width of the frame. Checked by scripts/check-image-sizes.mjs: change it
 * together with the layout in base.css.
 */
export const SIZES = {
  card: '(min-width: 1360px) 442px, (min-width: 1018px) 34vw, (min-width: 670px) 50vw, 101vw',
  /** Two cards in a row at most. */
  cardHalf: '(min-width: 1360px) 672px, (min-width: 670px) 50vw, 101vw',
  /** The first card on the Rent Boats home page. */
  cardWide: '(min-width: 1360px) 465px, (min-width: 901px) 36vw, 94vw',
  cardSmall: '(min-width: 1360px) 410px, (min-width: 901px) 31vw, (min-width: 670px) 50vw, 101vw',
  compare2: '(min-width: 1360px) 672px, (min-width: 583px) 50vw, 101vw',
  compare3: '(min-width: 1360px) 442px, (min-width: 883px) 34vw, (min-width: 583px) 50vw, 101vw',
  feature: '(min-width: 1360px) 795px, (min-width: 901px) max(700px, 60vw), max(94vw, 416px)',
  editorial: '(min-width: 1360px) 1055px, (min-width: 901px) 80vw, 185vw',
  heroAloha: '(min-width: 1360px) 1155px, (min-width: 901px) 88vw, 118vw',
  heroRent: '(min-width: 901px) 940px, max(87vw, 416px)',
  hero: '(min-width: 1360px) 740px, (min-width: 901px) 56vw, max(118vw, 416px)',
  galleryLarge: '(min-width: 1455px) 1045px, (min-width: 701px) 76vw, 94vw',
  gallerySmall: '(min-width: 1455px) 515px, (min-width: 701px) 37vw, 69vw',
  galleryLast: '(min-width: 1360px) 622px, (min-width: 701px) 48vw, 94vw',
  /** Opened photo: the frame is at most 72 % of the window high and 16:10. */
  full: 'min(100vw, 116vh)',
} as const;

export interface MediaProps {
  slot: string;
  media: Record<string, PublicMedia>;
  sizes?: string;
  priority?: boolean;
  className?: string;
  /** Show the "original photo pending" tag on placeholders. */
  showTag?: boolean;
}

export function srcSet(m: PublicMedia, format: 'avif' | 'webp' | 'jpg'): string {
  return m.variants
    .filter((v) => v.format === format)
    .map((v) => `/media/${m.id}/${v.file} ${v.width}w`)
    .join(', ');
}

export function Picture({ m, sizes, priority, className }: { m: PublicMedia; sizes: string; priority?: boolean; className?: string }) {
  const jpgs = m.variants.filter((v) => v.format === 'jpg');
  const fallback = jpgs.find((v) => v.width >= 900) ?? jpgs.at(-1);
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={srcSet(m, 'avif')} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(m, 'webp')} sizes={sizes} />
      <img
        src={fallback ? `/media/${m.id}/${fallback.file}` : ''}
        srcSet={srcSet(m, 'jpg')}
        sizes={sizes}
        alt={m.alt}
        width={m.width}
        height={m.height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        style={{ objectPosition: `${m.focalX * 100}% ${m.focalY * 100}%` }}
      />
    </picture>
  );
}

export function Media({ slot, media, sizes = SIZES.cardHalf, priority, className = '', showTag = true }: MediaProps) {
  const m = media[slot];
  const info = getSlot(slot);
  const category = info?.category ?? 'rent';
  if (m) {
    return (
      <figure className={`media media--photo ${className}`}>
        <Picture m={m} sizes={sizes} priority={priority} />
        <figcaption className="media__credit">Photo: {m.credit}</figcaption>
      </figure>
    );
  }
  const seed = [...slot].reduce((a, c) => a + c.charCodeAt(0), 0);
  const label = LABELS[category] ?? 'Original';
  return (
    <div className={`media media--placeholder media--${category} ${className}`} role="img" aria-label={`Placeholder: original ${label} photography pending approval`}>
      <Contours seed={seed} />
      {showTag && <span className="media__tag">{label} photo pending</span>}
    </div>
  );
}
