/**
 * Indicative price table (seasons × weekday/weekend/holiday), owner-maintained in the admin.
 *
 * It is NOT the booking price: FareHarbor stays the only source of live price, fees and availability.
 * A table is shown publicly only when it is owner-approved (status "approved" with a source) AND not past its
 * `validThrough` date, so a forgotten table can never keep showing stale prices.
 */
import { z } from 'zod';

const STATUSES = ['approved', 'published-unverified', 'conflict', 'unknown'] as const;

export const PRICE_MAX = 100_000;
export const MAX_SEASONS = 4;
export const MAX_HOLIDAYS = 12;
export const MAX_OPTIONS = 6;
export type DayType = 'weekday' | 'weekend' | 'holiday';
export const DAY_TYPES: DayType[] = ['weekday', 'weekend', 'holiday'];
export const DAY_TYPE_LABEL: Record<DayType, string> = { weekday: 'Weekday', weekend: 'Weekend', holiday: 'Holiday' };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Day index 0..365 of an MM-DD inside a leap year (so 02-29 is valid and mapping is stable). */
function dayIndex(mmdd: string): number | null {
  const m = /^(\d{2})-(\d{2})$/.exec(mmdd);
  if (!m) return null;
  const t = Date.UTC(2024, Number(m[1]) - 1, Number(m[2]));
  const d = new Date(t);
  if (d.getUTCMonth() !== Number(m[1]) - 1 || d.getUTCDate() !== Number(m[2])) return null;
  return Math.round((t - Date.UTC(2024, 0, 1)) / 86_400_000);
}

const mmdd = z.string().refine((s) => dayIndex(s) !== null, 'Use MM-DD, e.g. 05-15');
const isoDate = z.string().refine(isIsoDate, 'Use a real date (YYYY-MM-DD)');
const price = z.number().int('Whole dollars only').min(1, 'Price must be at least $1').max(PRICE_MAX).nullable();

const seasonSchema = z.object({ name: z.string().trim().min(1, 'Season name required').max(40), start: mmdd, end: mmdd });
const holidaySchema = z.object({ name: z.string().trim().min(1, 'Holiday name required').max(60), start: isoDate, end: isoDate });
const optionSchema = z.object({
  label: z.string().trim().min(1, 'Duration/option label required').max(40),
  prices: z.array(z.object({ weekday: price, weekend: price, holiday: price })),
});

export const priceTableSchema = z
  .object({
    status: z.enum(STATUSES),
    source: z.string().max(300).optional(),
    note: z.string().max(300).optional(),
    /** Last calendar day (Destin) on which the table may be shown. Forces periodic owner review. */
    validThrough: isoDate,
    weekendIncludesFriday: z.boolean(),
    seasons: z.array(seasonSchema).min(1, 'Add at least one season').max(MAX_SEASONS),
    holidays: z.array(holidaySchema).max(MAX_HOLIDAYS),
    options: z.array(optionSchema).min(1, 'Add at least one duration/option').max(MAX_OPTIONS),
  })
  .superRefine((t, ctx) => {
    const issue = (message: string, path: (string | number)[]) => ctx.addIssue({ code: 'custom', message, path });
    if (t.status !== 'unknown' && !t.source?.trim()) issue('A source / evidence is required (e.g. owner e-mail, date).', ['source']);
    t.holidays.forEach((h, i) => { if (h.end < h.start) issue(`Holiday “${h.name}”: end is before start.`, ['holidays', i]); });
    t.options.forEach((o, i) => { if (o.prices.length !== t.seasons.length) issue(`Option “${o.label}” must have prices for each season.`, ['options', i]); });
    if (!t.options.some((o) => o.prices.some((p) => p.weekday !== null || p.weekend !== null || p.holiday !== null))) issue('Enter at least one price.', ['options']);
    const owner = new Array<number>(366).fill(-1);
    t.seasons.forEach((s, si) => {
      const a = dayIndex(s.start), b = dayIndex(s.end);
      if (a === null || b === null) return;
      const days: number[] = [];
      if (a <= b) for (let d = a; d <= b; d++) days.push(d);
      else { for (let d = a; d < 366; d++) days.push(d); for (let d = 0; d <= b; d++) days.push(d); }
      for (const d of days) {
        if (owner[d] !== -1 && owner[d] !== si) { issue(`Seasons “${t.seasons[owner[d]!]!.name}” and “${s.name}” overlap.`, ['seasons', si]); return; }
        owner[d] = si;
      }
    });
  });

export type PriceTable = z.infer<typeof priceTableSchema>;

/** Empty skeleton used by the admin form. */
export const emptyPriceTable = (): PriceTable => ({
  status: 'unknown',
  validThrough: `${new Date().getUTCFullYear()}-12-31`,
  weekendIncludesFriday: false,
  seasons: [{ name: 'All year', start: '01-01', end: '12-31' }],
  holidays: [],
  options: [],
});

/** Owner-approved and not expired → may be shown publicly. `today` is the Destin calendar date. */
export function isPriceTableVisible(t: PriceTable | undefined | null, today: string): t is PriceTable {
  return Boolean(t && t.status === 'approved' && t.source?.trim() && today <= t.validThrough);
}

export function seasonIndexFor(t: PriceTable, date: string): number | null {
  if (!isIsoDate(date)) return null;
  const d = dayIndex(date.slice(5));
  if (d === null) return null;
  for (let i = 0; i < t.seasons.length; i++) {
    const a = dayIndex(t.seasons[i]!.start)!, b = dayIndex(t.seasons[i]!.end)!;
    if (a <= b ? d >= a && d <= b : d >= a || d <= b) return i;
  }
  return null;
}

/** holiday > weekend > weekday. Weekend = Sat/Sun (+Fri when enabled). */
export function dayTypeFor(t: PriceTable, date: string): { type: DayType; holiday?: string } {
  const h = t.holidays.find((x) => date >= x.start && date <= x.end);
  if (h) return { type: 'holiday', holiday: h.name };
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
  if (dow === 0 || dow === 6 || (t.weekendIncludesFriday && dow === 5)) return { type: 'weekend' };
  return { type: 'weekday' };
}

export type PriceQuote =
  | { ok: true; season: string; dayType: DayType; holiday?: string; options: { label: string; price: number | null }[] }
  | { ok: false; reason: 'invalid-date' | 'no-season' };

export function quoteFor(t: PriceTable, date: string): PriceQuote {
  const si = seasonIndexFor(t, date);
  if (!isIsoDate(date)) return { ok: false, reason: 'invalid-date' };
  if (si === null) return { ok: false, reason: 'no-season' };
  const dt = dayTypeFor(t, date);
  return {
    ok: true,
    season: t.seasons[si]!.name,
    dayType: dt.type,
    ...(dt.holiday ? { holiday: dt.holiday } : {}),
    options: t.options.map((o) => ({ label: o.label, price: o.prices[si]?.[dt.type] ?? null })),
  };
}

/** Lowest published price anywhere in the table (for “from $X”). */
export function fromPrice(t: PriceTable): number | null {
  const all = t.options.flatMap((o) => o.prices.flatMap((p) => [p.weekday, p.weekend, p.holiday])).filter((x): x is number => x !== null);
  return all.length ? Math.min(...all) : null;
}

export const formatUsd = (n: number): string => `$${n.toLocaleString('en-US')}`;

export function formatMonthDay(mmddValue: string): string {
  const m = /^(\d{2})-(\d{2})$/.exec(mmddValue);
  return m ? `${MONTHS[Number(m[1]) - 1]} ${Number(m[2])}` : mmddValue;
}

export function formatIsoShort(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
