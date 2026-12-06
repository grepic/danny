import { describe, expect, it } from 'vitest';
import { fromPrice, isPriceTableVisible, priceTableSchema, quoteFor, validateOverride, resolveSite, type PriceTable } from '../src/index.ts';

const table = (over: Partial<PriceTable> = {}): PriceTable => ({
  status: 'approved',
  source: 'Owner e-mail 2026-12-01 (test fixture)',
  validThrough: '2027-12-31',
  weekendIncludesFriday: false,
  seasons: [
    { name: 'Peak', start: '05-15', end: '09-05' },
    { name: 'Off-season', start: '09-06', end: '05-14' }, // wraps over new year
  ],
  holidays: [{ name: 'Memorial Day weekend', start: '2027-05-28', end: '2027-05-31' }],
  options: [
    { label: '4 hours', prices: [{ weekday: 400, weekend: 500, holiday: 600 }, { weekday: 200, weekend: 250, holiday: null }] },
    { label: '8 hours', prices: [{ weekday: 700, weekend: 800, holiday: 900 }, { weekday: 350, weekend: 400, holiday: null }] },
  ],
  ...over,
});

describe('indicative price table', () => {
  it('accepts a valid table and rejects overlapping seasons', () => {
    expect(priceTableSchema.safeParse(table()).success).toBe(true);
    const bad = table({ seasons: [{ name: 'A', start: '01-01', end: '06-30' }, { name: 'B', start: '06-30', end: '12-31' }] });
    const r = priceTableSchema.safeParse(bad);
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('overlap');
  });
  it('rejects wrong price counts, bad dates, decimals and approval without a source', () => {
    expect(priceTableSchema.safeParse(table({ options: [{ label: 'x', prices: [{ weekday: 1, weekend: 1, holiday: 1 }] }] })).success).toBe(false);
    expect(priceTableSchema.safeParse(table({ validThrough: '2027-02-31' })).success).toBe(false);
    expect(priceTableSchema.safeParse(table({ source: '' })).success).toBe(false);
    expect(priceTableSchema.safeParse(table({ holidays: [{ name: 'x', start: '2027-06-02', end: '2027-06-01' }] })).success).toBe(false);
    const o = table(); o.options[0]!.prices[0]!.weekday = 399.5;
    expect(priceTableSchema.safeParse(o).success).toBe(false);
    expect(priceTableSchema.safeParse(table({ options: [{ label: 'x', prices: [{ weekday: null, weekend: null, holiday: null }, { weekday: null, weekend: null, holiday: null }] }] })).success).toBe(false);
  });
  it('holiday beats weekend beats weekday, season wraps the new year', () => {
    const t = table();
    // 2027-05-29 is a Saturday inside the holiday range
    expect(quoteFor(t, '2027-05-29')).toMatchObject({ ok: true, season: 'Peak', dayType: 'holiday', holiday: 'Memorial Day weekend' });
    expect(quoteFor(t, '2027-07-10')).toMatchObject({ ok: true, season: 'Peak', dayType: 'weekend' }); // Saturday
    const wk = quoteFor(t, '2027-07-12'); // Monday
    expect(wk).toMatchObject({ ok: true, dayType: 'weekday' });
    expect(wk.ok && wk.options.map((o) => o.price)).toEqual([400, 700]);
    expect(quoteFor(t, '2027-01-12')).toMatchObject({ ok: true, season: 'Off-season' });
    expect(quoteFor(t, '2026-12-20')).toMatchObject({ ok: true, season: 'Off-season' });
  });
  it('Friday counts as weekend only when enabled; missing prices stay null (never invented)', () => {
    const fri = '2027-07-09';
    expect(quoteFor(table(), fri)).toMatchObject({ dayType: 'weekday' });
    expect(quoteFor(table({ weekendIncludesFriday: true }), fri)).toMatchObject({ dayType: 'weekend' });
    const q = quoteFor(table({ holidays: [{ name: 'New Year', start: '2027-01-01', end: '2027-01-01' }] }), '2027-01-01');
    expect(q.ok && q.options[0]!.price).toBeNull();
  });
  it('reports no-season gaps and invalid dates', () => {
    const t = table({ seasons: [{ name: 'Summer', start: '06-01', end: '08-31' }], options: [{ label: 'a', prices: [{ weekday: 1, weekend: 2, holiday: 3 }] }] });
    expect(quoteFor(t, '2027-01-12')).toEqual({ ok: false, reason: 'no-season' });
    expect(quoteFor(t, 'nope')).toEqual({ ok: false, reason: 'invalid-date' });
  });
  it('is visible only when approved with a source and not expired', () => {
    expect(isPriceTableVisible(table(), '2027-12-31')).toBe(true);
    expect(isPriceTableVisible(table(), '2028-01-01')).toBe(false);
    expect(isPriceTableVisible(table({ status: 'published-unverified' }), '2027-01-01')).toBe(false);
    expect(isPriceTableVisible(null, '2027-01-01')).toBe(false);
  });
  it('from-price is the lowest published value', () => {
    expect(fromPrice(table())).toBe(200);
  });
  it('is editable only through validated overrides and flows into resolveSite', () => {
    const key = 'service.aloha.pontoon.priceTable';
    expect(validateOverride('aloha', key, table()).ok).toBe(true);
    expect(validateOverride('aloha', key, { ...table(), seasons: [] }).ok).toBe(false);
    expect(resolveSite('aloha', { [key]: table() }).priceTables.pontoon?.options).toHaveLength(2);
    expect(resolveSite('aloha', { [key]: { garbage: true } }).priceTables.pontoon).toBeUndefined();
    expect(resolveSite('aloha').priceTables).toEqual({});
  });
});

import { parsePriceTableForm, priceTableFormValues, priceField } from '../src/index.ts';
describe('admin price form <-> table', () => {
  it('round-trips a table through form fields', () => {
    const t = table();
    const vals = priceTableFormValues(t);
    const parsed = parsePriceTableForm((n) => vals[n] ?? '');
    expect(parsed.ok).toBe(true);
    expect(priceTableSchema.parse((parsed as { value: unknown }).value)).toEqual(t);
  });
  it('accepts $ and thousands separators, blank = not listed, and rejects text', () => {
    const vals = priceTableFormValues(table());
    vals[priceField(0, 0, 'weekday')] = '$1,250';
    vals[priceField(0, 1, 'weekday')] = '';
    const ok = parsePriceTableForm((n) => vals[n] ?? '');
    expect(ok.ok && priceTableSchema.parse(ok.value).options[0]!.prices.map((p) => p.weekday)).toEqual([1250, null]);
    vals[priceField(0, 0, 'weekend')] = 'abc';
    expect(parsePriceTableForm((n) => vals[n] ?? '')).toMatchObject({ ok: false });
  });
  it('rejects prices typed into an unused season column', () => {
    const vals = priceTableFormValues(table());
    vals[priceField(0, 3, 'weekday')] = '100';
    expect(parsePriceTableForm((n) => vals[n] ?? '')).toMatchObject({ ok: false });
  });
});
