import { describe, expect, it } from 'vitest';
import {
  bookingTargets, buildJsonLd, buildSearchIndex, buildSeo, destinToday, evaluatePlan, evaluateReleaseGate, getBookingHandoff, getPages, getRedirects,
  getRuntimeConfig, inquirySchema, isIndexable, isRegisteredBookingUrl, parseConsent, resolveSite, robotsTxt, routePath, sanitizeEvent, searchDocs,
  serializeConsent, serializeJsonLd, sitemapEntries, sniffImageType, splitCost, validateOverride, mediaSlots,
} from '../src/index.ts';

const NOW = new Date('2026-12-06T15:00:00Z'); // 09:00 in Destin

describe('route inventory', () => {
  it('preserves all 24 Aloha and 26 Rent Boats source routes (404 handled by not-found)', () => {
    expect(getPages('aloha')).toHaveLength(24);
    expect(getPages('rent-boats')).toHaveLength(26);
  });
  it('has unique titles, descriptions and one H1 per page within each brand', () => {
    for (const b of ['aloha', 'rent-boats'] as const) {
      const pages = getPages(b);
      expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
      expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length);
      for (const p of pages) {
        expect(p.title.length, p.slug).toBeLessThanOrEqual(70);
        expect(p.description.length, p.slug).toBeGreaterThanOrEqual(50);
        expect(p.description.length, p.slug).toBeLessThanOrEqual(170);
        expect(p.h1.length).toBeGreaterThan(3);
        expect(p.ogImage).toMatch(/^\/assets\/og\/[a-z0-9-]+\.jpg$/);
      }
    }
  });
  it('uses clean trailing-slash routes', () => {
    expect(routePath('')).toBe('/');
    expect(routePath('pontoon')).toBe('/pontoon/');
  });
  it('redirects every v0.21 .html file to its clean route without chains', () => {
    const r = getRedirects('rent-boats');
    expect(r.find((x) => x.source === '/double-decker.html')?.destination).toBe('/double-decker/');
    const destinations = new Set(r.map((x) => x.destination));
    for (const x of r) expect(r.some((y) => y.source === x.destination)).toBe(false);
    expect(destinations.has('/')).toBe(true);
  });
  it('only references media slots that exist', () => {
    const ids = new Set(mediaSlots.map((s) => s.slot));
    for (const b of ['aloha', 'rent-boats'] as const) for (const p of getPages(b)) if (p.heroSlot) expect(ids.has(p.heroSlot), p.heroSlot).toBe(true);
  });
});

describe('indexing is fail-closed', () => {
  it('disables indexing outside production or without approval', () => {
    expect(getRuntimeConfig('aloha', { DEPLOY_ENV: 'staging', INDEXING_APPROVED: 'true' }).indexingEnabled).toBe(false);
    expect(getRuntimeConfig('aloha', { DEPLOY_ENV: 'production' }).indexingEnabled).toBe(false);
    expect(getRuntimeConfig('aloha', { DEPLOY_ENV: 'production', INDEXING_APPROVED: 'true' }).indexingEnabled).toBe(true);
  });
  it('robots disallows all and sitemap is empty when disabled', () => {
    const cfg = getRuntimeConfig('aloha', {});
    expect(robotsTxt(cfg)).toContain('Disallow: /');
    expect(sitemapEntries('aloha', cfg)).toHaveLength(0);
  });
  it('production sitemap excludes utility, private and legal-pending pages', () => {
    const cfg = getRuntimeConfig('rent-boats', { DEPLOY_ENV: 'production', INDEXING_APPROVED: 'true' });
    const urls = sitemapEntries('rent-boats', cfg).map((e) => e.url);
    expect(urls).toContain('https://rentboatsdestinfl.com/');
    expect(urls).toContain('https://rentboatsdestinfl.com/fishing/');
    for (const bad of ['/plan/', '/search/', '/components/', '/privacy/', '/policies/']) expect(urls).not.toContain(`https://rentboatsdestinfl.com${bad}`);
    const legal = getPages('rent-boats').find((p) => p.slug === 'privacy')!;
    expect(isIndexable(legal, { ...cfg, legalApproved: true })).toBe(true);
  });
  it('builds absolute self-canonicals and OG metadata', () => {
    const cfg = getRuntimeConfig('aloha', { DEPLOY_ENV: 'production', INDEXING_APPROVED: 'true' });
    const seo = buildSeo('aloha', getPages('aloha').find((p) => p.slug === 'pontoon')!, cfg);
    expect(seo.canonical).toBe('https://alohapontoonrentals.com/pontoon/');
    expect(seo.openGraph.images[0]).toMatchObject({ url: 'https://alohapontoonrentals.com/assets/og/pontoon.jpg', width: 1200, height: 630 });
    expect(seo.robots.index).toBe(true);
  });
});

describe('structured data', () => {
  it('Aloha is a LocalBusiness, Rent Boats an Organization, no ratings or offers', () => {
    const a = JSON.stringify(buildJsonLd('aloha', getPages('aloha')[0]!, 'https://alohapontoonrentals.com'));
    const r = JSON.stringify(buildJsonLd('rent-boats', getPages('rent-boats').find((p) => p.slug === 'fishing')!, 'https://rentboatsdestinfl.com'));
    expect(a).toContain('"@type":"LocalBusiness"');
    expect(r).toContain('"@type":"Organization"');
    expect(r).toContain('"@type":"Service"');
    expect(r).toContain('Black Diamond Fishing Charters');
    for (const s of [a, r]) {
      expect(s).not.toMatch(/AggregateRating|"Review"|"Offer"|"price"/);
    }
  });
  it('emits BreadcrumbList and FAQPage where appropriate', () => {
    const faq = JSON.stringify(buildJsonLd('aloha', getPages('aloha').find((p) => p.slug === 'faq')!, 'https://x.test'));
    expect(faq).toContain('BreadcrumbList');
    expect(faq).toContain('FAQPage');
  });
  it('escapes < to prevent script injection', () => {
    expect(serializeJsonLd({ a: '</script><script>' })).not.toContain('</script>');
  });
});

describe('booking handoff', () => {
  it('only accepts registered FareHarbor targets', () => {
    for (const t of Object.values(bookingTargets)) expect(isRegisteredBookingUrl(t.url)).toBe(true);
    expect(isRegisteredBookingUrl('https://fareharbor.com/embeds/book/alohapontoonrentals/?full-items=yes&date=2026-01-01')).toBe(false);
    expect(isRegisteredBookingUrl('https://evil.example/fareharbor.com')).toBe(false);
    expect(isRegisteredBookingUrl('http://fareharbor.com/embeds/book/alohapontoonrentals/?full-items=yes')).toBe(false);
  });
  it('can be disabled by configuration', () => {
    expect(getBookingHandoff('pontoon', { bookingMode: 'disabled' }).url).toBeNull();
    expect(getBookingHandoff('pontoon', { bookingMode: 'published' }).url).toContain('alohapontoonrentals');
  });
  it('ignores an override that is not registered', () => {
    expect(getBookingHandoff('pontoon', { bookingMode: 'published' }, 'https://fareharbor.com/x').url).toBe(bookingTargets['aloha-fareharbor']!.url);
  });
});

describe('planner rules', () => {
  it('uses Destin calendar dates', () => {
    expect(destinToday(new Date('2026-12-07T03:00:00Z'))).toBe('2026-12-06');
  });
  it('rejects past dates and dates more than a year ahead', () => {
    expect(evaluatePlan({ serviceId: 'pontoon', date: '2026-12-05', guests: 4 }, NOW).errors.date).toBeTruthy();
    expect(evaluatePlan({ serviceId: 'pontoon', date: '2028-01-01', guests: 4 }, NOW).errors.date).toBeTruthy();
    expect(evaluatePlan({ serviceId: 'pontoon', date: '2026-02-30', guests: 4 }, NOW).errors.date).toBeTruthy();
  });
  it('recommends handoff only within the published maximum', () => {
    const ok = evaluatePlan({ serviceId: 'pontoon', date: '2026-12-20', guests: 12 }, NOW);
    expect(ok.capacityStatus).toBe('within-published-maximum');
    expect(ok.handoffRecommended).toBe(true);
    const over = evaluatePlan({ serviceId: 'pontoon', guests: 13 }, NOW);
    expect(over.capacityStatus).toBe('exceeds-published-maximum');
    expect(over.handoffRecommended).toBe(false);
    const dd = evaluatePlan({ serviceId: 'double-decker', guests: 14 }, NOW);
    expect(dd.handoffRecommended).toBe(true);
  });
  it('refuses handoff when capacity is unknown (fishing)', () => {
    const r = evaluatePlan({ serviceId: 'fishing', guests: 2 }, NOW);
    expect(r.capacityStatus).toBe('capacity-unknown');
    expect(r.handoffRecommended).toBe(false);
  });
  it('validates guests and quote input', () => {
    expect(evaluatePlan({ serviceId: 'pontoon', guests: '0' }, NOW).errors.guests).toBeTruthy();
    expect(evaluatePlan({ serviceId: 'pontoon', guests: '2.5' }, NOW).errors.guests).toBeTruthy();
    expect(evaluatePlan({ serviceId: 'pontoon', guests: 4, quote: '-1' }, NOW).errors.quote).toBeTruthy();
    expect(evaluatePlan({ serviceId: 'nope', guests: 4 }, NOW).ok).toBe(false);
    const r = evaluatePlan({ serviceId: 'pontoon', guests: 4, quote: '400', extra: '50.5' }, NOW);
    expect(r.total).toBe(450.5);
    expect(r.perPerson).toBe(112.63);
  });
  it('splits cost safely', () => {
    expect(splitCost(300, 0, 4)).toBe(75);
    expect(splitCost(300, 0, 0)).toBeNull();
    expect(splitCost(-1, 0, 2)).toBeNull();
  });
});

describe('analytics privacy', () => {
  it('drops unknown events and parameters and strips PII-like values', () => {
    expect(sanitizeEvent('purchase', { value: 10 })).toBeNull();
    const e = sanitizeEvent('booking_handoff', { service_id: 'pontoon', email: 'a@b.c', placement: 'hero', operator: 'Aloha' });
    expect(e?.params).toEqual({ service_id: 'pontoon', placement: 'hero', operator: 'Aloha' });
    expect(sanitizeEvent('phone_click', { placement: 'call 850-269-3333' })?.params).toEqual({});
  });
  it('round-trips consent and re-asks on version change', () => {
    const s = serializeConsent({ version: 1, analytics: true, decidedAt: '2026-12-06T00:00:00.000Z' });
    expect(parseConsent(s)?.analytics).toBe(true);
    expect(parseConsent(s.replace('v1', 'v2'))).toBeNull();
    expect(parseConsent('garbage')).toBeNull();
  });
});

describe('search', () => {
  it('finds relevant pages and ignores private routes', () => {
    const idx = buildSearchIndex('rent-boats');
    expect(idx.some((d) => d.path === '/components/')).toBe(false);
    expect(searchDocs(idx, 'waterslide').slice(0, 3).map((h) => h.path)).toContain('/double-decker/');
    expect(searchDocs(idx, 'parking').length).toBeGreaterThan(0);
    expect(searchDocs(idx, 'x')).toHaveLength(0);
  });
});

describe('validation', () => {
  const base = { name: 'A', email: 'a@example.test', topic: 'rental', message: 'Hello there team', privacy: 'yes', startedAt: '123' };
  it('accepts a valid enquiry and rejects bad input', () => {
    expect(inquirySchema.safeParse(base).success).toBe(true);
    expect(inquirySchema.safeParse({ ...base, email: 'x' }).success).toBe(false);
    expect(inquirySchema.safeParse({ ...base, website: 'spam' }).success).toBe(false);
    expect(inquirySchema.safeParse({ ...base, privacy: undefined }).success).toBe(false);
    expect(inquirySchema.safeParse({ ...base, guests: '200' }).success).toBe(false);
  });
  it('validates admin overrides', () => {
    expect(validateOverride('aloha', 'brand.aloha.phone', { value: '+1-850-269-3333', status: 'approved' }).ok).toBe(true);
    expect(validateOverride('aloha', 'brand.aloha.phone', { value: '555', status: 'approved' }).ok).toBe(false);
    expect(validateOverride('aloha', 'service.aloha.pontoon.bookingUrl', 'https://evil.example').ok).toBe(false);
    expect(validateOverride('aloha', 'unknown.key', 'x').ok).toBe(false);
  });
  it('applies only valid overrides', () => {
    const s = resolveSite('aloha', { 'page.aloha.home.title': 'A new valid homepage title here', 'page.aloha.faq.title': 'x' });
    expect(s.pages[0]!.title).toBe('A new valid homepage title here');
    expect(s.pages.find((p) => p.slug === 'faq')!.title).not.toBe('x');
    const hidden = resolveSite('rent-boats', { 'service.rent-boats.fishing.published': false });
    expect(hidden.services.map((x) => x.id)).not.toContain('fishing');
    expect(hidden.pages.map((p) => p.slug)).not.toContain('fishing');
  });
  it('detects image types by magic bytes', () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImageType(new Uint8Array([0x3c, 0x73, 0x76, 0x67]))).toBeNull();
  });
});

describe('release gate', () => {
  it('is blocked with the supplied data', () => {
    const g = evaluateReleaseGate({ env: {} });
    expect(g.releaseReady).toBe(false);
    expect(g.checks.find((c) => c.id === 'aloha.address')?.passed).toBe(false);
  });
});
