import { z } from 'zod';
import type { BrandId, PageContent } from './types.ts';
import { getPages } from './routes.ts';
import { applyPageText, pageTextSchema, type PageText } from './page-text.ts';

/**
 * Pages created in the admin. One stored value holds the whole page, so it goes through the same
 * draft → preview → publish workflow as every other field; without a published value the address is a 404.
 */
export interface CustomPage {
  /** Short name used in breadcrumbs, menus and search. */
  name: string;
  title: string;
  description: string;
  /** Keep the page out of Google and the sitemap. */
  noindex: boolean;
  text: PageText;
}

const RESERVED = new Set(['home', 'healthz', 'new', 'api', 'media', 'assets', 'admin', 'login', 'index', 'sitemap', 'robots', 'manifest', 'favicon', '404', '500']);
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Null when the address can be used for a new page. */
export function slugProblem(brand: BrandId, slug: string): string | null {
  if (slug.length < 2 || slug.length > 40 || !SLUG.test(slug)) return 'Use 2–40 lowercase letters, numbers and single hyphens, e.g. “dolphin-tours”.';
  if (RESERVED.has(slug)) return 'This address is reserved by the website.';
  if (getPages(brand).some((p) => p.slug === slug)) return 'This address already belongs to a page.';
  return null;
}

export const customPageKey = (brand: BrandId, slug: string) => `custom.${brand}.${slug}`;
export function customPageSlug(brand: BrandId, key: string): string | null {
  const prefix = `custom.${brand}.`;
  if (!key.startsWith(prefix)) return null;
  const slug = key.slice(prefix.length);
  return slugProblem(brand, slug) ? null : slug;
}

/** An empty page with the site's own share image; it holds no text, so nothing is invented. */
export function blankPage(brand: BrandId, slug: string): PageContent {
  const home = getPages(brand)[0]!;
  return { slug, kind: 'article', title: '', description: '', h1: '', breadcrumb: '', indexing: 'candidate', sections: [], ogImage: home.ogImage, ogImageAlt: home.ogImageAlt, reviewed: '2000-01-01', custom: true };
}

const line = (min: number, max: number) => z.string().trim().min(min, min === 1 ? 'Required' : `At least ${min} characters`).max(max, `Too long (max ${max} characters)`);

export function customPageSchema(brand: BrandId, slug: string) {
  return z.object({
    name: line(1, 40),
    title: line(10, 70),
    description: line(50, 170),
    noindex: z.boolean(),
    text: pageTextSchema(brand, blankPage(brand, slug)),
  });
}

export function buildCustomPage(brand: BrandId, slug: string, v: CustomPage): PageContent {
  return { ...applyPageText(blankPage(brand, slug), v.text), title: v.title, description: v.description, breadcrumb: v.name, indexing: v.noindex ? 'utility' : 'candidate' };
}
