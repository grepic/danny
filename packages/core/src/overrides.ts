import { z } from 'zod';
import type { BrandId, FactStatus } from './types.ts';
import { isRegisteredBookingUrl } from './booking.ts';
import { getPages } from './routes.ts';
import { brands } from './brands.ts';
import { priceTableSchema } from './pricing.ts';
import { customPageSchema, customPageSlug } from './custom-page.ts';
import { menuSchema } from './menu.ts';
import { compareSchema } from './compare.ts';
import { labelsSchema } from './labels.ts';
import { describePath, pageTextKey, pageTextSchema } from './page-text.ts';

/**
 * Admin-editable fields. Every value is validated with the same schema on save
 * (admin) and on read (public apps) so a corrupted record can never reach a page.
 */
export const FACT_STATUSES: FactStatus[] = ['approved', 'published-unverified', 'conflict', 'unknown'];

const factOf = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ value: value.nullable(), status: z.enum(FACT_STATUSES as [FactStatus, ...FactStatus[]]), source: z.string().max(300).optional(), note: z.string().max(500).optional() });

export type FieldKind = 'text' | 'textarea' | 'fact-text' | 'fact-number' | 'booking-url' | 'boolean' | 'price-table' | StructuredKind;
/** Whole documents with their own editor (Pages, Menu & labels). */
export type StructuredKind = 'page-text' | 'custom-page' | 'menu' | 'labels' | 'compare';
export const STRUCTURED_KINDS: readonly string[] = ['page-text', 'custom-page', 'menu', 'labels', 'compare'] satisfies StructuredKind[];

export interface EditableField {
  key: string;
  label: string;
  group: string;
  kind: FieldKind;
  schema: z.ZodTypeAny;
  help?: string;
}

const cache = new Map<BrandId, EditableField[]>();

/** Fields derive only from static content, so they are built once per brand. */
export function editableFields(brand: BrandId): EditableField[] {
  let f = cache.get(brand);
  if (!f) cache.set(brand, (f = buildFields(brand)));
  return f;
}

function buildFields(brand: BrandId): EditableField[] {
  const b = brands[brand];
  const fields: EditableField[] = [
    { key: `brand.${brand}.phone`, label: 'Public phone', group: 'Business profile', kind: 'fact-text', schema: factOf(z.string().regex(/^\+1-\d{3}-\d{3}-\d{4}$/, 'Format +1-850-555-0100')), help: 'E.164 style +1-850-555-0100.' },
    { key: `brand.${brand}.email`, label: 'Public email', group: 'Business profile', kind: 'fact-text', schema: factOf(z.email()) },
    { key: `brand.${brand}.openingHours`, label: 'Opening hours (human-readable)', group: 'Business profile', kind: 'fact-text', schema: factOf(z.string().max(200)), help: 'Write “Daily 8:00 AM – 6:00 PM” or “Mon–Fri 8 AM – 6 PM; Sat, Sun 9 AM – 5 PM” so that Google can read approved hours too.' },
    { key: `brand.${brand}.legalName`, label: 'Legal name / DBA', group: 'Business profile', kind: 'fact-text', schema: factOf(z.string().max(200)) },
    { key: `brand.${brand}.announcement`, label: 'Site notice (e.g. seasonal message)', group: 'Business profile', kind: 'text', schema: z.string().max(160) },
    { key: `menu.${brand}`, label: 'Menu and footer links', group: 'Site', kind: 'menu', schema: menuSchema(brand) },
    { key: `labels.${brand}`, label: 'Buttons and form labels', group: 'Site', kind: 'labels', schema: labelsSchema(brand) },
    { key: `compare.${brand}`, label: 'Comparison table', group: 'Site', kind: 'compare', schema: compareSchema(brand) },
  ];
  for (const id of b.serviceIds) {
    fields.push(
      { key: `service.${brand}.${id}.tagline`, label: `${id}: short text on the boat card`, group: 'Services', kind: 'text', schema: z.string().trim().min(5).max(160) },
      { key: `service.${brand}.${id}.capacity`, label: `${id}: passenger capacity`, group: 'Services', kind: 'fact-number', schema: factOf(z.number().int().min(1).max(150)), help: 'Approved per-vessel maximum including crew rules.' },
      { key: `service.${brand}.${id}.pricingNote`, label: `${id}: pricing reference`, group: 'Services', kind: 'fact-text', schema: factOf(z.string().max(200)), help: 'Only an owner-approved reference (e.g. “from $X, see checkout”). Leave unknown otherwise.' },
      { key: `service.${brand}.${id}.priceTable`, label: `${id}: indicative price table`, group: 'Pricing', kind: 'price-table', schema: priceTableSchema, help: 'Seasons × weekday/weekend/holiday. Edited on the Pricing page; shown publicly only when approved and not expired.' },
      { key: `service.${brand}.${id}.bookingUrl`, label: `${id}: booking URL`, group: 'Services', kind: 'booking-url', schema: z.string().refine(isRegisteredBookingUrl, 'Must be a registered FareHarbor booking target.') },
      { key: `service.${brand}.${id}.published`, label: `${id}: show on site`, group: 'Services', kind: 'boolean', schema: z.boolean() },
    );
  }
  for (const p of getPages(brand)) {
    if (p.indexing === 'private') continue;
    const slug = p.slug || 'home';
    fields.push(
      { key: `page.${brand}.${slug}.title`, label: `/${p.slug}: SEO title`, group: 'SEO metadata', kind: 'text', schema: z.string().min(10).max(70) },
      { key: `page.${brand}.${slug}.description`, label: `/${p.slug}: meta description`, group: 'SEO metadata', kind: 'textarea', schema: z.string().min(50).max(170) },
      { key: pageTextKey(brand, p), label: `/${p.slug}: page texts`, group: 'Pages', kind: 'page-text', schema: pageTextSchema(brand, p) },
    );
  }
  return fields;
}

export function findField(brand: BrandId, key: string): EditableField | undefined {
  const slug = customPageSlug(brand, key);
  if (slug) return { key, label: `/${slug}: page created in the admin`, group: 'Pages', kind: 'custom-page', schema: customPageSchema(brand, slug) };
  return editableFields(brand).find((f) => f.key === key);
}

const SITE_PATH: Record<string, string> = { groups: 'Dropdown menu', links: 'link', footer: 'Footer column', columns: 'Column', rows: 'Row', values: 'value' };

/** "Row 2, value 1" for menu and comparison issues. */
function describeSitePath(path: PropertyKey[]): string {
  const out: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const k = String(path[i]);
    if (SITE_PATH[k]) out.push(typeof path[i + 1] === 'number' ? `${SITE_PATH[k]} ${Number(path[++i]) + 1}` : SITE_PATH[k]!);
    else out.push(k === 'label' ? 'name' : k === 'href' ? 'page' : k);
  }
  const s = out.join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function where(kind: FieldKind, path: PropertyKey[]): string {
  if (!path.length) return '';
  if (kind === 'page-text') return `${describePath(path)}: `;
  if (kind === 'custom-page') return `${path[0] === 'text' && path.length > 1 ? describePath(path.slice(1)) : { name: 'Page name', title: 'SEO title', description: 'Meta description' }[String(path[0])] ?? String(path[0])}: `;
  if (kind === 'menu' || kind === 'compare') return `${describeSitePath(path)}: `;
  return '';
}

export function validateOverride(brand: BrandId, key: string, value: unknown): { ok: true; value: unknown } | { ok: false; error: string } {
  const f = findField(brand, key);
  if (!f) return { ok: false, error: 'Unknown field' };
  const r = f.schema.safeParse(value);
  if (r.success) return { ok: true, value: r.data };
  const issue = r.error.issues[0];
  return { ok: false, error: (issue ? where(f.kind, issue.path) : '') + (issue?.message ?? 'Invalid value') };
}
