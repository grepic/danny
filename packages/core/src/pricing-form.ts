/**
 * Pure conversion between the admin Pricing form (flat named fields) and a PriceTable.
 * Kept in core so it is unit-tested without a browser or database.
 */
import { MAX_HOLIDAYS, MAX_OPTIONS, MAX_SEASONS, emptyPriceTable, type DayType, type PriceTable } from './pricing.ts';

const SHORT: Record<DayType, string> = { weekday: 'wd', weekend: 'we', holiday: 'hol' };
const KINDS: DayType[] = ['weekday', 'weekend', 'holiday'];

export type Getter = (name: string) => string;
export type ParsedForm = { ok: true; value: unknown } | { ok: false; error: string };

export const priceField = (opt: number, season: number, kind: DayType) => `p${opt}_${season}_${SHORT[kind]}`;

export function parsePriceTableForm(get: Getter): ParsedForm {
  const t = (name: string, max = 300) => get(name).trim().slice(0, max);
  const seasonSlots: number[] = [];
  const seasons: { name: string; start: string; end: string }[] = [];
  for (let i = 0; i < MAX_SEASONS; i++) {
    const s = { name: t(`s${i}_name`, 40), start: t(`s${i}_start`, 5), end: t(`s${i}_end`, 5) };
    if (s.name || s.start || s.end) { seasonSlots.push(i); seasons.push(s); }
  }
  const holidays: { name: string; start: string; end: string }[] = [];
  for (let i = 0; i < MAX_HOLIDAYS; i++) {
    const h = { name: t(`h${i}_name`, 60), start: t(`h${i}_start`, 10), end: t(`h${i}_end`, 10) };
    if (h.name || h.start || h.end) holidays.push({ ...h, end: h.end || h.start });
  }
  const options: { label: string; prices: { weekday: number | null; weekend: number | null; holiday: number | null }[] }[] = [];
  for (let o = 0; o < MAX_OPTIONS; o++) {
    const label = t(`o${o}_label`, 40);
    const raw = (s: number, k: DayType) => t(priceField(o, s, k), 12).replace(/[$,\s]/g, '');
    for (let s = 0; s < MAX_SEASONS; s++) {
      if (!seasonSlots.includes(s) && KINDS.some((k) => raw(s, k) !== '')) return { ok: false, error: `Option ${o + 1}: prices were entered for season column ${s + 1}, which has no name or dates.` };
    }
    const prices = seasonSlots.map((s) => {
      const row = {} as Record<DayType, number | null>;
      for (const k of KINDS) {
        const r = raw(s, k);
        row[k] = r === '' ? null : Number(r);
      }
      return row;
    });
    const hasPrice = prices.some((p) => KINDS.some((k) => p[k] !== null));
    if (!label && !hasPrice) continue;
    for (const p of prices) for (const k of KINDS) if (p[k] !== null && !Number.isFinite(p[k])) return { ok: false, error: `Option ${o + 1}: a price is not a number.` };
    options.push({ label, prices });
  }
  const status = t('status', 40);
  return {
    ok: true,
    value: {
      status,
      ...(t('source') ? { source: t('source') } : {}),
      ...(t('note') ? { note: t('note') } : {}),
      validThrough: t('validThrough', 10),
      weekendIncludesFriday: get('weekendIncludesFriday') === 'on',
      seasons,
      holidays,
      options,
    },
  };
}

/** Flat default values for the form (draft, published, or an empty skeleton). */
export function priceTableFormValues(table: PriceTable | null | undefined): Record<string, string> {
  const t = table ?? emptyPriceTable();
  const v: Record<string, string> = {
    status: t.status, source: t.source ?? '', note: t.note ?? '', validThrough: t.validThrough,
    weekendIncludesFriday: t.weekendIncludesFriday ? 'on' : '',
  };
  t.seasons.forEach((s, i) => { v[`s${i}_name`] = s.name; v[`s${i}_start`] = s.start; v[`s${i}_end`] = s.end; });
  t.holidays.forEach((h, i) => { v[`h${i}_name`] = h.name; v[`h${i}_start`] = h.start; v[`h${i}_end`] = h.end; });
  t.options.forEach((o, i) => {
    v[`o${i}_label`] = o.label;
    o.prices.forEach((p, s) => { for (const k of KINDS) v[priceField(i, s, k)] = p[k] === null ? '' : String(p[k]); });
  });
  return v;
}
