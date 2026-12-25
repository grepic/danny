import type { Brand, BrandId, Fact, NavLink, PageContent, Service, ServiceKind } from './types.ts';
import { brands } from './brands.ts';
import { services as baseServices } from './catalog.ts';
import { getPages, routePath } from './routes.ts';
import { validateOverride } from './overrides.ts';
import { applyPageText, dropDeadLinks, pageTextKey, type PageText } from './page-text.ts';
import { buildCustomPage, customPageSlug, type CustomPage } from './custom-page.ts';
import { defaultMenu, visibleMenu, type SiteMenu } from './menu.ts';
import { defaultCompare, type CompareText } from './compare.ts';
import { defaultLabels, type Labels } from './labels.ts';
import type { PriceTable } from './pricing.ts';

export type OverrideMap = Record<string, unknown>;

export interface ResolvedSite {
  brand: Brand;
  services: Service[];
  pages: PageContent[];
  announcement: string | null;
  bookingUrlOverrides: Partial<Record<ServiceKind, string>>;
  pricingNotes: Partial<Record<ServiceKind, Fact<string>>>;
  /** Validated indicative price tables (visibility — approval/expiry — is decided at render time). */
  priceTables: Partial<Record<ServiceKind, PriceTable>>;
  /** Links next to the dropdown menus (`brand.nav`) in the header. */
  navLinks: NavLink[];
  labels: Labels;
  compare: CompareText;
}

/**
 * Merge seed content with validated, published admin overrides.
 * Invalid override values are ignored (and reported by the admin), never rendered.
 */
export function resolveSite(brandId: BrandId, overrides: OverrideMap = {}): ResolvedSite {
  const get = <T>(key: string): T | undefined => {
    if (!(key in overrides)) return undefined;
    const r = validateOverride(brandId, key, overrides[key]);
    return r.ok ? (r.value as T) : undefined;
  };
  const base = brands[brandId];
  const brand: Brand = {
    ...base,
    phone: get<Fact<string>>(`brand.${brandId}.phone`) ?? base.phone,
    email: get<Fact<string>>(`brand.${brandId}.email`) ?? base.email,
    openingHours: get<Fact<string>>(`brand.${brandId}.openingHours`) ?? base.openingHours,
    legalName: get<Fact<string>>(`brand.${brandId}.legalName`) ?? base.legalName,
  };
  const bookingUrlOverrides: ResolvedSite['bookingUrlOverrides'] = {};
  const pricingNotes: ResolvedSite['pricingNotes'] = {};
  const priceTables: ResolvedSite['priceTables'] = {};
  const services: Service[] = [];
  for (const id of base.serviceIds) {
    const s = baseServices[id];
    if (get<boolean>(`service.${brandId}.${id}.published`) === false) continue;
    const url = get<string>(`service.${brandId}.${id}.bookingUrl`);
    if (url) bookingUrlOverrides[id] = url;
    const pn = get<Fact<string>>(`service.${brandId}.${id}.pricingNote`);
    if (pn) pricingNotes[id] = pn;
    const pt = get<PriceTable>(`service.${brandId}.${id}.priceTable`);
    if (pt) priceTables[id] = pt;
    services.push({ ...s, tagline: get<string>(`service.${brandId}.${id}.tagline`) ?? s.tagline, capacity: get<Fact<number>>(`service.${brandId}.${id}.capacity`) ?? s.capacity });
  }
  const hidden = new Set(base.serviceIds.filter((id) => !services.some((s) => s.id === id)));
  const all = getPages(brandId)
    .filter((p) => !(p.kind === 'service' && p.serviceId && hidden.has(p.serviceId)))
    .map((p) => {
      const slug = p.slug || 'home';
      const text = get<PageText>(pageTextKey(brandId, p));
      return {
        ...(text ? applyPageText(p, text) : p),
        title: get<string>(`page.${brandId}.${slug}.title`) ?? p.title,
        description: get<string>(`page.${brandId}.${slug}.description`) ?? p.description,
      };
    });
  for (const key of Object.keys(overrides).sort()) {
    const slug = customPageSlug(brandId, key);
    const v = slug ? get<CustomPage>(key) : undefined;
    if (slug && v) all.push(buildCustomPage(brandId, slug, v));
  }
  const paths = new Set(all.map((p) => routePath(p.slug)));
  const exists = (href: string) => !href.startsWith('/') || paths.has(href.replace(/[?#].*$/, ''));
  const pages = all.map((p) => dropDeadLinks(p, exists));
  const menu = visibleMenu(get<SiteMenu>(`menu.${brandId}`) ?? defaultMenu(brandId), exists);
  const labels = { ...defaultLabels(brandId), ...get<Labels>(`labels.${brandId}`) };
  const compare = get<CompareText>(`compare.${brandId}`) ?? defaultCompare(brandId);
  const announcement = get<string>(`brand.${brandId}.announcement`) || null;
  return { brand: { ...brand, nav: menu.groups, footer: menu.footer }, services, pages, announcement, bookingUrlOverrides, pricingNotes, priceTables, navLinks: menu.links, labels, compare };
}
