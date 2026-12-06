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
  const fallback = jpgs[Math.min(1, jpgs.length - 1)] ?? jpgs[0];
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

export function Media({ slot, media, sizes = '(min-width: 900px) 50vw, 100vw', priority, className = '', showTag = true }: MediaProps) {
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
