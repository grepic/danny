import { describe, expect, it } from 'vitest';
import {
  applyPageText, buildJsonLd, buildSearchIndex, getPages, getPageText, getRuntimeConfig, pageTextKey, resolveSite, searchDocs, sitemapEntries, validateOverride,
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
    for (const bad of ['javascript:alert(1)', 'https://evil.example/', '//evil.example', '/components/', '/nope/']) expect(link(bad), bad).toBe(false);
  });

  it('ignores a stored text that no longer matches the page layout', () => {
    const t = getPageText(page('aloha', ''));
    t.h1 = 'Old layout';
    t.sections.pop();
    expect(resolveSite('aloha', { 'page.aloha.home.text': t }).pages[0]!.h1).toBe(page('aloha', '').h1);
    expect(edit('aloha', '', (x) => { delete x.blocks['slogan']; }).ok).toBe(false);
    expect(edit('aloha', '', (x) => { x.blocks['extra'] = 'x'; }).ok).toBe(false);
  });
});
