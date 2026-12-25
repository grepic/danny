import { z } from 'zod';
import type { BrandId } from './types.ts';
import { brands } from './brands.ts';
import { services } from './catalog.ts';

/**
 * Comparison table. `{capacity}`, `{departure}` and `{operator}` are filled from the verified facts of the boat, so a
 * number changes in one place only.
 */
export interface CompareText {
  columns: { id: string; label: string }[];
  /** `values[i]` belongs to `columns[i]`. */
  rows: { label: string; values: string[] }[];
}
export const COMPARE_TOKENS = ['capacity', 'departure', 'operator'] as const;

export function defaultCompare(brand: BrandId): CompareText {
  const same = (n: number, v: string) => Array.from({ length: n }, () => v);
  if (brand === 'aloha') {
    return {
      columns: [{ id: 'shorter', label: 'Shorter outing' }, { id: 'longer', label: 'Longer day afloat' }],
      rows: [
        { label: 'Best for', values: ['A family visit to Crab Island with young children', 'A leisurely pace, lunch aboard, more time at the sandbar'] },
        { label: 'Capacity', values: same(2, '{capacity}') },
        { label: 'Durations', values: same(2, 'Offered durations shown at checkout') },
        { label: 'Price', values: same(2, 'Live rate at checkout') },
        { label: 'Booking', values: same(2, 'Aloha’s FareHarbor page') },
      ],
    };
  }
  return {
    columns: brands[brand].serviceIds.map((id) => ({ id, label: services[id].shortName })),
    rows: [
      { label: 'Best for', values: ['Relaxed family day, Crab Island', 'Groups who want waterslides', 'A fishing-focused trip with crew'] },
      { label: 'Who drives', values: ['Self-drive or optional paid driver', 'Optional driver advertised', 'Captain-led charter'] },
      { label: 'Capacity', values: same(3, '{capacity}') },
      { label: 'Departure', values: same(3, '{departure}') },
      { label: 'Price', values: same(3, 'Live rate at checkout') },
      { label: 'Booking', values: same(3, '{operator} on FareHarbor') },
    ],
  };
}

const text = (max: number) => z.string().trim().min(1, 'Required').max(max, `Too long (max ${max} characters)`);

export function compareSchema(brand: BrandId) {
  const ids = defaultCompare(brand).columns.map((c) => c.id);
  const value = text(200).refine((s) => [...s.matchAll(/\{([^}]*)\}/g)].every((m) => (COMPARE_TOKENS as readonly string[]).includes(m[1]!)), `Only {${COMPARE_TOKENS.join('}, {')}} can be used in curly brackets`);
  return z.object({
    columns: z.array(z.object({ id: z.string(), label: text(40) })).refine((c) => c.map((x) => x.id).join() === ids.join(), 'Unknown column'),
    rows: z.array(z.object({ label: text(40), values: z.array(value).length(ids.length) })).min(1, 'Keep at least one row').max(15, 'At most 15 rows'),
  });
}
