import { z } from 'zod';
import type { BrandId, NavGroup, NavLink } from './types.ts';
import { brands } from './brands.ts';
import { getPages, routePath } from './routes.ts';

/** Main menu (dropdown groups + direct links) and footer columns, editable in the admin. */
export interface SiteMenu {
  groups: NavGroup[];
  links: NavLink[];
  footer: NavGroup[];
}

export function defaultMenu(brand: BrandId): SiteMenu {
  const copy = (g: NavGroup[]) => g.map((x) => ({ label: x.label, links: x.links.map((l) => ({ href: l.href, label: l.label })) }));
  return { groups: copy(brands[brand].nav), links: [{ href: '/contact/', label: 'Contact' }], footer: copy(brands[brand].footer) };
}

const label = z.string().trim().min(1, 'Required').max(40, 'Too long (max 40 characters)');

/** Only pages of the same site: bookings go through the registered FareHarbor buttons, never through a menu link. */
export function menuSchema(brand: BrandId) {
  const priv = getPages(brand).filter((p) => p.indexing === 'private').map((p) => routePath(p.slug));
  const link = z.object({ href: z.string().regex(/^\/(?:[a-z0-9-]{1,40}\/)?$/, 'Choose a page of this website').refine((h) => !priv.includes(h), 'Choose a page of this website'), label });
  const group = z.object({ label, links: z.array(link).min(1, 'Keep at least one link').max(12, 'At most 12 links') });
  return z
    .object({ groups: z.array(group).max(5, 'At most 5 dropdown menus'), links: z.array(link).max(3, 'At most 3 direct links'), footer: z.array(group).min(1, 'Keep at least one column').max(3, 'At most 3 columns') })
    .superRefine((m, ctx) => {
      if (!m.groups.length && !m.links.length) ctx.addIssue({ code: 'custom', path: ['groups'], message: 'The menu cannot be empty' });
      if (!m.footer.some((g) => g.links.some((l) => l.href === '/privacy/'))) ctx.addIssue({ code: 'custom', path: ['footer'], message: 'Keep a link to the Privacy policy in the footer' });
    });
}

/** Leaves out links to pages that are not public, and groups that end up empty. */
export function visibleMenu(m: SiteMenu, exists: (href: string) => boolean): SiteMenu {
  const groups = (g: NavGroup[]) => g.map((x) => ({ ...x, links: x.links.filter((l) => exists(l.href)) })).filter((x) => x.links.length);
  return { groups: groups(m.groups), links: m.links.filter((l) => exists(l.href)), footer: groups(m.footer) };
}
