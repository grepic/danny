import { describe, expect, it } from 'vitest';
import { buildJsonLd, getPages, parseOpeningHours, resolveSite, robotsTxt, getRuntimeConfig, withPublishedDates } from '../src/index.ts';

describe('opening hours for search engines', () => {
  it('understands plain texts', () => {
    expect(parseOpeningHours('Daily 8:00 AM – 6:00 PM')).toEqual([{ dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '08:00', closes: '18:00' }]);
    expect(parseOpeningHours('Mon–Fri: 8 AM – 12:30 PM; Sat, Sun 9am to 5pm')).toEqual([
      { dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '12:30' },
      { dayOfWeek: ['Saturday', 'Sunday'], opens: '09:00', closes: '17:00' },
    ]);
    expect(parseOpeningHours('Fri to Mon 12 PM - 11 PM')![0]).toMatchObject({ dayOfWeek: ['Friday', 'Saturday', 'Sunday', 'Monday'], opens: '12:00' });
    expect(parseOpeningHours('Tues & Thurs 8 AM - 9 AM')![0]!.dayOfWeek).toEqual(['Tuesday', 'Thursday']);
  });
  it('never guesses', () => {
    for (const t of ['', 'Daily', 'Daily 8:00 AM – 6:00 PM (summer only)', 'Daily 8 – 6', 'Mon–Fri 8 AM – 6 PM; closed in January', 'Mon 8 AM – 6 PM; Mon 7 PM – 9 PM', 'Daily 6 PM – 2 AM', 'By appointment', 'Mo-Xy 8 AM - 9 AM', 'Daily 13 AM - 2 PM']) expect(parseOpeningHours(t), t).toBeNull();
  });
});

describe('structured data follows the admin', () => {
  const home = getPages('aloha')[0]!;
  const ld = (o: Record<string, unknown>) => JSON.stringify(buildJsonLd('aloha', home, 'https://x.test', resolveSite('aloha', o).brand));
  it('uses the published phone and approved hours', () => {
    const s = ld({ 'brand.aloha.phone': { value: '+1-850-555-0100', status: 'approved' }, 'brand.aloha.openingHours': { value: 'Daily 8 AM – 6 PM', status: 'approved' } });
    expect(s).toContain('"telephone":"+1-850-555-0100"');
    expect(s).not.toContain('850-269-3333');
    expect(s).not.toContain('legalName');
    expect(ld({ 'brand.aloha.legalName': { value: 'Test LLC', status: 'approved' } })).toContain('"legalName":"Test LLC"');
    expect(s).toContain('"opens":"08:00","closes":"18:00"');
    expect(ld({ 'brand.aloha.openingHours': { value: 'Daily 8 AM – 6 PM', status: 'unknown' } })).not.toContain('openingHours');
  });
  it('leaves the disputed address out until it is approved', () => {
    expect(ld({})).not.toContain('streetAddress');
    const brand = resolveSite('aloha').brand;
    expect(JSON.stringify(buildJsonLd('aloha', home, 'https://x.test', { ...brand, address: { ...brand.address, status: 'approved' } }))).toContain('streetAddress');
  });
});

describe('search engines', () => {
  it('can read the noindex of utility pages', () => {
    const txt = robotsTxt(getRuntimeConfig('aloha', { DEPLOY_ENV: 'production', INDEXING_APPROVED: 'true' }));
    expect(txt).not.toMatch(/Disallow: \/(search|plan|)\/?$/m);
    expect(txt).toContain('Sitemap: ');
  });
  it('see the day a page was last published', () => {
    const d = Object.fromEntries(withPublishedDates('aloha', getPages('aloha'), { 'page.aloha.faq.title': '2099-01-01', 'service.aloha.pontoon.priceTable': '2099-02-02', 'page.aloha.home.text': '2000-01-01' }).map((p) => [p.slug, p.reviewed]));
    expect(d).toMatchObject({ faq: '2099-01-01', rates: '2099-02-02', pontoon: '2099-02-02' });
    expect(d['']).toBe(getPages('aloha')[0]!.reviewed);
  });
});
