import type { BrandId, PageContent } from './types.ts';
import { alohaPages } from './content/aloha.ts';
import { rentBoatsPages } from './content/rent-boats.ts';
import type { RuntimeConfig } from './config.ts';

const PAGES: Record<BrandId, PageContent[]> = { aloha: alohaPages, 'rent-boats': rentBoatsPages };

export function getPages(brand: BrandId): PageContent[] {
  return PAGES[brand];
}

export function getPage(brand: BrandId, slug: string): PageContent | undefined {
  return PAGES[brand].find((p) => p.slug === slug);
}

/** Clean, trailing-slash route path for a slug. */
export function routePath(slug: string): string {
  return slug ? `/${slug}/` : '/';
}

export function absoluteUrl(siteUrl: string, path: string): string {
  return siteUrl.replace(/\/+$/, '') + (path.startsWith('/') ? path : `/${path}`);
}

/** Whether a page may be indexed in the current runtime configuration. */
export function isIndexable(page: PageContent, cfg: Pick<RuntimeConfig, 'indexingEnabled' | 'legalApproved'>): boolean {
  if (!cfg.indexingEnabled) return false;
  if (page.indexing === 'candidate') return true;
  if (page.indexing === 'legal-pending') return cfg.legalApproved;
  return false;
}

/** Whether a route exists publicly in this environment. Private routes are dev/staging only. */
export function isRoutePublic(page: PageContent, cfg: Pick<RuntimeConfig, 'designReviewEnabled'>): boolean {
  return page.indexing !== 'private' || cfg.designReviewEnabled;
}

export function sitemapEntries(brand: BrandId, cfg: RuntimeConfig, pages: PageContent[] = getPages(brand)): { url: string; lastModified: string }[] {
  return pages
    .filter((p) => isIndexable(p, cfg))
    .map((p) => ({ url: absoluteUrl(cfg.siteUrl, routePath(p.slug)), lastModified: p.reviewed }));
}

export function breadcrumbTrail(brand: BrandId, page: PageContent): { name: string; path: string }[] {
  const home = getPage(brand, '')!;
  if (page.slug === '') return [{ name: home.breadcrumb, path: '/' }];
  const trail = [{ name: 'Home', path: '/' }];
  if (page.kind === 'legal') trail.push({ name: brand === 'aloha' ? 'Booking & weather' : 'Booking terms', path: '/policies/' });
  if (page.kind === 'service') trail.push({ name: brand === 'aloha' ? 'Our boats' : 'All experiences', path: '/fleet/' });
  trail.push({ name: page.breadcrumb, path: routePath(page.slug) });
  return trail;
}

/** Pages carry the day their content was last published in the admin (sitemap lastmod, dateModified). */
export function withPublishedDates(brand: BrandId, pages: PageContent[], dates: Record<string, string>): PageContent[] {
  const newest = (match: (key: string) => boolean) => Object.keys(dates).reduce((d, k) => (match(k) && dates[k]! > d ? dates[k]! : d), '');
  return pages.map((p) => {
    const own = [`page.${brand}.${p.slug || 'home'}.`, ...(p.kind === 'service' ? [`service.${brand}.${p.serviceId}.`] : []), ...(p.kind === 'rates' ? [`service.${brand}.`] : [])];
    const d = newest((k) => k === `custom.${brand}.${p.slug}` || own.some((o) => k.startsWith(o)));
    return d > p.reviewed ? { ...p, reviewed: d } : p;
  });
}
