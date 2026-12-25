import 'server-only';
import { blankPage, buildCustomPage, customPageKey, customPageSlug, getPages, getPageText, pageTextKey, resolveSite, routePath, slugProblem, validateOverride, type BrandId, type CustomPage, type PageContent } from '@destin/core';
import { listOverrides, type OverrideRow } from '@destin/db';

/** What the page editor edits: SEO + texts, and for pages created in the admin also their name and Google setting. */
export type PageValue = Pick<CustomPage, 'title' | 'description' | 'text'> & Partial<Pick<CustomPage, 'name' | 'noindex'>>;

export interface AdminPage {
  page: PageContent;
  slug: string;
  custom: boolean;
  /** Stored fields that make up the page. `name` tells which part of the editor's value belongs to the field. */
  fields: { name: 'title' | 'description' | 'text' | 'page'; key: string; label: string; seed: unknown; draft: unknown; published: unknown }[];
  draft: boolean;
  published: boolean;
}

export async function overrideRows(brand: BrandId): Promise<Map<string, OverrideRow>> {
  return new Map((await listOverrides(brand)).filter((r) => r.draft !== null || r.published !== null).map((r) => [r.key, r]));
}

function build(brand: BrandId, page: PageContent, rows: Map<string, OverrideRow>): AdminPage {
  const slug = page.slug || 'home';
  const defs: Omit<AdminPage['fields'][number], 'draft' | 'published'>[] = page.custom
    ? [{ name: 'page', key: customPageKey(brand, slug), label: '', seed: null }]
    : [
        { name: 'title', key: `page.${brand}.${slug}.title`, label: 'SEO title', seed: page.title },
        { name: 'description', key: `page.${brand}.${slug}.description`, label: 'Meta description', seed: page.description },
        { name: 'text', key: pageTextKey(brand, page), label: '', seed: getPageText(page) },
      ];
  const fields = defs.map((f) => ({ ...f, draft: rows.get(f.key)?.draft ?? null, published: rows.get(f.key)?.published ?? null }));
  return { page, slug, custom: Boolean(page.custom), fields, draft: fields.some((f) => f.draft !== null), published: fields.some((f) => f.published !== null) };
}

/** Every page the admin can edit: the website's own pages, then pages created here. */
export async function adminPages(brand: BrandId): Promise<AdminPage[]> {
  const rows = await overrideRows(brand);
  const out = getPages(brand).filter((p) => p.indexing !== 'private').map((p) => build(brand, p, rows));
  for (const [key, r] of rows) {
    const slug = customPageSlug(brand, key);
    if (!slug) continue;
    const v = validateOverride(brand, key, r.draft ?? r.published);
    out.push(build(brand, v.ok ? buildCustomPage(brand, slug, v.value as CustomPage) : { ...blankPage(brand, slug), breadcrumb: slug }, rows));
  }
  return out;
}

/** An existing page, or an empty one when the address is free. */
export function findAdminPage(brand: BrandId, pages: AdminPage[], slug: string): AdminPage | null {
  return pages.find((p) => p.slug === slug) ?? (slugProblem(brand, slug) ? null : build(brand, blankPage(brand, slug), new Map()));
}

export interface LinkOption {
  href: string;
  label: string;
}

/** Pages a link can point to. Unpublished ones are offered but marked; the site leaves such links out until they are public. */
export function linkOptions(brand: BrandId, pages: AdminPage[], extra: string[] = []): LinkOption[] {
  const live = new Set(resolveSite(brand, Object.fromEntries(pages.flatMap((p) => p.fields).filter((f) => f.published !== null).map((f) => [f.key, f.published]))).pages.map((p) => p.slug));
  const own = pages.map((p) => ({ href: routePath(p.page.slug), label: `${p.page.breadcrumb} (${routePath(p.page.slug)})${live.has(p.page.slug) ? '' : ' – not public yet'}` }));
  return [...own, ...extra.filter((h) => !own.some((o) => o.href === h)).map((h) => ({ href: h, label: h }))];
}

/** Compare values ignoring the edit date. */
export const sameValue = (a: unknown, b: unknown) => {
  const s = (x: unknown) => JSON.stringify(x, (k, v) => (k === 'edited' ? undefined : v));
  return s(a) === s(b);
};

/** All href values in a page or menu value, for checking that they exist. */
export function hrefsIn(v: unknown): string[] {
  if (Array.isArray(v)) return v.flatMap(hrefsIn);
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => (k === 'href' && typeof x === 'string' ? [x] : hrefsIn(x)));
  return [];
}
