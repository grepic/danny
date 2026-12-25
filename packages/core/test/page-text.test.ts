import { describe, expect, it } from 'vitest';
import {
  applyPageText, blankPage, buildJsonLd, buildSearchIndex, defaultCompare, defaultLabels, defaultMenu, fill, getBrand, getPages, getPageText, getRuntimeConfig, labelGroup, pageTextKey, resolveSite, searchDocs, sitemapEntries, slugProblem, validateOverride,
  type BrandId, type PageText,
} from '../src/index.ts';

const page = (b: BrandId, slug: string) => getPages(b).find((p) => p.slug === slug)!;
const edit = (b: BrandId, slug: string, fn: (t: PageText) => void) => {
  const t = structuredClone(getPageText(page(b, slug)));
  fn(t);
  return validateOverride(b, pageTextKey(b, page(b, slug)), t);
};

describe('editable page texts', () => {
  it('accepts the original texts of every page and reproduces the page exactly', () => {
    for (const b of ['aloha', 'rent-boats'] as const) {
      for (const p of getPages(b).filter((x) => x.indexing !== 'private')) {
        const r = validateOverride(b, pageTextKey(b, p), getPageText(p));
        expect(r, `${b}/${p.slug}`).toMatchObject({ ok: true });
        if (r.ok) expect(JSON.parse(JSON.stringify(applyPageText(p, r.value as PageText)))).toEqual(JSON.parse(JSON.stringify(p)));
      }
    }
  });

  it('does not offer private pages', () => {
    expect(validateOverride('aloha', 'page.aloha.components.text', {}).ok).toBe(false);
  });

  it('flows into the page, FAQ structured data, search and lastmod', () => {
    const r = edit('aloha', 'faq', (t) => {
      t.h1 = 'Questions, answered';
      const faq = t.sections.find((s) => s.type === 'faq')!;
      if (faq.type === 'faq') faq.items = [{ q: 'Is there a zebra aboard?', a: 'No.\nNever.' }, ...faq.items];
      t.edited = '2099-01-02';
    });
    expect(r.ok).toBe(true);
    const site = resolveSite('aloha', { 'page.aloha.faq.text': r.ok && r.value });
    const p = site.pages.find((x) => x.slug === 'faq')!;
    expect(p.h1).toBe('Questions, answered');
    expect(JSON.stringify(buildJsonLd('aloha', p, 'https://x.test'))).toContain('Is there a zebra aboard?');
    expect(searchDocs(buildSearchIndex('aloha', site.pages), 'zebra').map((h) => h.path)).toEqual(['/faq/']);
    expect(searchDocs(buildSearchIndex('aloha'), 'zebra')).toEqual([]);
    const cfg = { ...getRuntimeConfig('aloha', {}), indexingEnabled: true };
    expect(sitemapEntries('aloha', cfg, site.pages).find((e) => e.url.endsWith('/faq/'))!.lastModified).toBe('2099-01-02');
  });

  it('explains where the problem is', () => {
    expect(edit('aloha', '', (t) => { t.h1 = '  '; })).toEqual({ ok: false, error: 'Main heading: Required' });
    expect(edit('aloha', '', (t) => { const s = t.sections[0]!; if (s.type === 'cards') s.items[1]!.title = ''; })).toEqual({ ok: false, error: 'Section 1, item 2, title: Required' });
    expect(edit('aloha', '', (t) => { t.h1 = 'x'.repeat(101); }).ok).toBe(false);
    expect(edit('aloha', '', (t) => { t.lead = 'a\u0000b'; }).ok).toBe(false);
  });

  it('allows only links to pages of the same site or links already on the page', () => {
    const link = (href: string) => edit('aloha', '', (t) => { const s = t.sections[0]!; if (s.type === 'cards') s.items[0]!.href = href; }).ok;
    expect(link('/faq/')).toBe(true);
    expect(link('')).toBe(true);
    for (const bad of ['javascript:alert(1)', 'https://evil.example/', '//evil.example', '/components/', '/faq/../x/']) expect(link(bad), bad).toBe(false);
  });

  it('drops a link to a page that does not exist instead of publishing a dead end', () => {
    const r = edit('aloha', '', (t) => { const s = t.sections[0]!; if (s.type === 'cards') { s.items[0]!.href = '/gone/'; s.links = [{ href: '/gone/', label: 'Gone' }, { href: '/faq/', label: 'FAQ' }]; } });
    expect(r.ok).toBe(true);
    const html = JSON.stringify(resolveSite('aloha', { 'page.aloha.home.text': r.ok && r.value }).pages[0]);
    expect(html).not.toContain('/gone/');
    expect(html).toContain('"label":"FAQ"');
  });

  it('ignores a stored text that no longer matches the page layout', () => {
    const t = getPageText(page('aloha', ''));
    t.h1 = 'Old layout';
    delete t.blocks['slogan'];
    expect(resolveSite('aloha', { 'page.aloha.home.text': t }).pages[0]!.h1).toBe(page('aloha', '').h1);
    expect(edit('aloha', '', (x) => { x.blocks['extra'] = 'x'; }).ok).toBe(false);
    expect(edit('aloha', '', (x) => { x.parts.pop(); }).ok).toBe(false);
  });

  it('still reads texts saved by 1.2.0, which had no links, button or parts', () => {
    for (const p of getPages('rent-boats').filter((x) => x.indexing !== 'private')) {
      const t = JSON.parse(JSON.stringify(getPageText(p)));
      delete t.cta;
      delete t.parts;
      for (const s of t.sections) delete s.links;
      const r = validateOverride('rent-boats', pageTextKey('rent-boats', p), t);
      expect(r.ok && r.value, p.slug).toEqual(getPageText(p));
    }
  });

  it('reorders, adds and removes sections and home page parts', () => {
    const r = edit('aloha', '', (t) => {
      t.sections = [t.sections[2]!, t.sections[0]!, { type: 'prose', heading: 'New', body: ['Text'] }];
      t.parts = [...t.parts].reverse();
      t.parts[0]!.show = false;
    });
    const p = resolveSite('aloha', { 'page.aloha.home.text': r.ok && r.value }).pages[0]!;
    expect(p.sections.map((s) => s.type)).toEqual(['local', 'cards', 'prose']);
    expect(p.parts![0]).toMatchObject({ key: 'sections', hidden: true });
    const twice = edit('aloha', 'guide', (t) => { const c = t.sections.find((s) => s.type === 'checklist')!; t.sections.push(structuredClone(c)); });
    expect(twice).toMatchObject({ ok: false, error: expect.stringContaining('only once') });
    expect(edit('aloha', 'privacy', (t) => { t.sections.push({ type: 'cost-split', heading: 'x', intro: 'x' }); }).ok).toBe(false);
    expect(edit('aloha', 'faq', (t) => { t.cta = { label: 'Go', href: '' }; })).toMatchObject({ ok: false, error: expect.stringContaining('Button') });
  });
});

describe('pages created in the admin', () => {
  const value = () => ({ name: 'Dolphins', title: 'Dolphin tours in Destin', description: 'x'.repeat(60), noindex: false, text: { ...getPageText(blankPage('aloha', 'dolphins')), h1: 'Dolphin day', sections: [{ type: 'local' as const, eyebrow: '', heading: 'Where', body: 'Near the pass', links: [] }], edited: '2026-12-25' } });
  const cfg = { ...getRuntimeConfig('aloha', {}), indexingEnabled: true };

  it('get a route, breadcrumb, search, sitemap and menu link', () => {
    const menu = defaultMenu('aloha');
    menu.links.push({ href: '/dolphins/', label: 'Dolphins' });
    const only = resolveSite('aloha', { 'menu.aloha': menu });
    expect(only.navLinks.map((l) => l.label)).toEqual(['Contact']); // page not public → no dead link
    const site = resolveSite('aloha', { 'menu.aloha': menu, 'custom.aloha.dolphins': value() });
    expect(site.navLinks.map((l) => l.label)).toEqual(['Contact', 'Dolphins']);
    const p = site.pages.find((x) => x.slug === 'dolphins')!;
    expect(JSON.stringify(buildJsonLd('aloha', p, 'https://x.test'))).toContain('"name":"Dolphins"');
    expect(searchDocs(buildSearchIndex('aloha', site.pages), 'dolphin').map((h) => h.path)).toEqual(['/dolphins/']);
    expect(sitemapEntries('aloha', cfg, site.pages).find((e) => e.url.endsWith('/dolphins/'))).toMatchObject({ lastModified: '2026-12-25' });
    const hidden = resolveSite('aloha', { 'custom.aloha.dolphins': { ...value(), noindex: true } });
    expect(sitemapEntries('aloha', cfg, hidden.pages).some((e) => e.url.includes('dolphins'))).toBe(false);
    expect(resolveSite('rent-boats', { 'custom.aloha.dolphins': value() }).pages.some((x) => x.slug === 'dolphins')).toBe(false);
  });

  it('cannot take an existing, reserved or malformed address', () => {
    for (const s of ['faq', 'components', 'api', 'media', 'x', 'A-b', 'a--b', '-a', 'a/b', 'a'.repeat(41)]) {
      expect(slugProblem('aloha', s), s).not.toBeNull();
      expect(validateOverride('aloha', `custom.aloha.${s}`, value()).ok, s).toBe(false);
    }
    expect(slugProblem('aloha', 'dolphin-tours')).toBeNull();
  });

  it('need real content', () => {
    const v = value();
    expect(validateOverride('aloha', 'custom.aloha.dolphins', { ...v, description: 'short' })).toEqual({ ok: false, error: 'Meta description: At least 50 characters' });
    expect(validateOverride('aloha', 'custom.aloha.dolphins', { ...v, text: { ...v.text, sections: [] } }).ok).toBe(false);
  });
});

describe('menu, labels and comparison', () => {
  it('defaults reproduce the site', () => {
    for (const b of ['aloha', 'rent-boats'] as const) {
      expect(validateOverride(b, `menu.${b}`, defaultMenu(b))).toEqual({ ok: true, value: defaultMenu(b) });
      expect(validateOverride(b, `compare.${b}`, defaultCompare(b))).toEqual({ ok: true, value: defaultCompare(b) });
      expect(validateOverride(b, `labels.${b}`, defaultLabels(b))).toEqual({ ok: true, value: defaultLabels(b) });
      expect(resolveSite(b).brand.nav).toEqual(getBrand(b).nav);
      expect(resolveSite(b).brand.footer).toEqual(getBrand(b).footer);
    }
  });

  it('menu links stay on the site and the privacy policy stays in the footer', () => {
    const m = (fn: (x: ReturnType<typeof defaultMenu>) => void) => { const x = defaultMenu('aloha'); fn(x); return validateOverride('aloha', 'menu.aloha', x); };
    for (const href of ['https://fareharbor.com/x', 'javascript:alert(1)', '//evil.example/', '/components/']) expect(m((x) => { x.links[0]!.href = href; }).ok, href).toBe(false);
    expect(m((x) => { x.footer = x.footer.slice(0, 1); })).toMatchObject({ ok: false, error: expect.stringContaining('Privacy') });
    expect(m((x) => { x.groups[1]!.links[0]!.label = ''; })).toEqual({ ok: false, error: 'Dropdown menu 2, link 1, name: Required' });
  });

  it('hides a menu link to a hidden boat', () => {
    const nav = resolveSite('rent-boats', { 'service.rent-boats.fishing.published': false }).brand.nav;
    expect(JSON.stringify(nav)).not.toContain('/fishing/');
  });

  it('labels keep their placeholders and stay plain text', () => {
    const l = (v: object) => validateOverride('aloha', 'labels.aloha', v);
    expect(l({ 'book.call': 'Ring {phone}', 'gone.key': 'x' })).toEqual({ ok: true, value: { 'book.call': 'Ring {phone}' } });
    expect(l({ 'book.call': 'Ring us' })).toEqual({ ok: false, error: 'Booking panel – Call button: Keep {phone} in the text' });
    for (const bad of ['', '<b>x</b>', 'a {x}', 'x'.repeat(200)]) expect(l({ 'form.send': bad }).ok, bad).toBe(false);
    expect(resolveSite('aloha', { 'labels.aloha': { 'form.send': 'Go' } }).labels).toMatchObject({ 'form.send': 'Go', 'form.name': 'Name *' });
    expect(fill('{a} of {b} {c}', { a: 1, b: '{a}' })).toBe('1 of {a} {c}');
    expect(labelGroup({ 'form.x': '1', 'plan.x': '2' }, 'form')).toEqual({ x: '1' });
  });

  it('comparison accepts only known tokens', () => {
    const c = defaultCompare('aloha');
    c.rows[0]!.values[0] = 'Up to {people}';
    expect(validateOverride('aloha', 'compare.aloha', c)).toMatchObject({ ok: false, error: expect.stringContaining('Row 1, value 1') });
  });
});
