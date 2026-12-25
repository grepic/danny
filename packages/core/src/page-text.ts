import { z } from 'zod';
import type { BrandId, LinkItem, PageContent, Section } from './types.ts';
import { getPages, routePath } from './routes.ts';

/**
 * Admin-editable page copy. One value per page holds every visible text, so a page is drafted, previewed and
 * published as a whole. Sections and their items can be added, removed and reordered; how each type looks stays in
 * code, as do the page's fixed layout parts (hero, booking panel, planner …).
 * Values are plain text — React escapes them, HTML is never interpreted.
 */
export const PAGE_TEXT_LIMITS = { eyebrow: 80, h1: 100, heading: 140, lead: 500, body: 3000, items: 40, sections: 20, links: 8 } as const;
const L = PAGE_TEXT_LIMITS;

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]/;
const clean = (max: number) =>
  z.string().transform((s) => s.replace(/\r\n?/g, '\n').trim()).pipe(z.string().max(max, `Too long (max ${max} characters)`).refine((s) => !CONTROL.test(s), 'Contains invisible control characters'));
const req = (max: number) => clean(max).pipe(z.string().min(1, 'Required'));
const opt = (max: number) => clean(max);
const list = <T extends z.ZodTypeAny>(t: T, max: number = L.items) => z.array(t).min(1, 'Keep at least one item').max(max, `At most ${max} items`);

const item = z.object({ kicker: opt(40), title: req(L.heading), body: req(L.body), href: z.string().max(500) });
const items = list(item, 12);
const eyebrow = opt(L.eyebrow);
const heading = req(L.heading);

const link = z.object({ href: z.string().min(1, 'Choose a page').max(500), label: req(80) });
const links = z.array(link).max(L.links, `At most ${L.links} links`);

const sectionText = z.discriminatedUnion('type', [
  z.object({ type: z.literal('cards'), eyebrow, heading, intro: opt(L.lead), items, links }),
  z.object({ type: z.literal('steps'), eyebrow, heading, items }),
  z.object({ type: z.literal('faq'), eyebrow, heading, intro: opt(L.lead), items: list(z.object({ q: req(200), a: req(L.body) })) }),
  z.object({ type: z.literal('local'), eyebrow, heading, body: req(L.body), links }),
  z.object({ type: z.literal('prose'), heading, body: list(req(L.body)) }),
  z.object({ type: z.literal('resources'), eyebrow, heading, body: list(req(L.body)), links }),
  z.object({ type: z.literal('checklist'), eyebrow, heading, intro: opt(L.lead), items: list(req(300)) }),
  z.object({ type: z.literal('cost-split'), heading, intro: req(L.lead) }),
  z.object({ type: z.literal('map'), heading, intro: req(L.lead) }),
  z.object({ type: z.literal('planner-cta'), eyebrow, heading, body: req(L.lead) }),
]);

export const SECTION_TYPES = sectionText.options.map((o) => o.shape.type.value);
/** Interactive sections keep state or an address, so a page can hold each of them once. */
export const SINGLE_SECTIONS: readonly string[] = ['checklist', 'cost-split', 'map'];
/** Section types that can be added to a page. Legal pages are plain text only. */
export function addableSections(p: PageContent): SectionText['type'][] {
  return p.kind === 'legal' ? ['prose'] : SECTION_TYPES;
}
/** Pages whose hero shows an optional button. */
export const hasHeroButton = (p: PageContent) => !['home', 'service', 'components'].includes(p.kind);

export type SectionText = z.infer<typeof sectionText>;
export type ItemText = z.infer<typeof item>;

const pageText = z.object({
  h1: req(L.h1),
  eyebrow,
  lead: opt(L.lead),
  /** Fixed layout texts of the page (home page blocks …), by block key. */
  blocks: z.record(z.string(), req(L.body)),
  sections: z.array(sectionText).max(L.sections, `At most ${L.sections} sections`),
  /** Button under the introduction; empty label = no button. */
  cta: z.object({ label: opt(60), href: z.string().max(500) }),
  /** Order and visibility of the fixed layout parts (home page). */
  parts: z.array(z.object({ key: z.string(), show: z.boolean() })),
  /** Date of the last edit; becomes the page's "last reviewed"/lastmod date. */
  edited: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type PageText = z.infer<typeof pageText>;

const slugKey = (p: PageContent) => p.slug || 'home';
export const pageTextKey = (brand: BrandId, p: PageContent) => `page.${brand}.${slugKey(p)}.text`;

function toSectionText(s: Section): SectionText {
  const links = 'links' in s ? (s.links ?? []).map((l) => ({ href: l.href, label: l.label })) : [];
  const base = { eyebrow: ('eyebrow' in s && s.eyebrow) || '', heading: s.heading };
  switch (s.type) {
    case 'cards':
      return { type: s.type, ...base, intro: s.intro ?? '', items: s.items.map((i) => ({ kicker: i.kicker ?? '', title: i.title, body: i.body, href: i.href ?? '' })), links };
    case 'steps':
      return { type: s.type, ...base, items: s.items.map((i) => ({ kicker: i.kicker ?? '', title: i.title, body: i.body, href: i.href ?? '' })) };
    case 'faq':
      return { type: s.type, ...base, intro: s.intro ?? '', items: s.items.map((i) => ({ q: i.q, a: i.a })) };
    case 'local':
      return { type: s.type, ...base, body: s.body, links };
    case 'planner-cta':
      return { type: s.type, ...base, body: s.body };
    case 'prose':
      return { type: s.type, heading: s.heading, body: [...s.body] };
    case 'resources':
      return { type: s.type, ...base, body: [...s.body], links };
    case 'checklist':
      return { type: s.type, ...base, intro: s.intro ?? '', items: [...s.items] };
    case 'cost-split':
    case 'map':
      return { type: s.type, heading: s.heading, intro: s.intro };
  }
}

/** The page's current copy in editable form. */
export function getPageText(p: PageContent): PageText {
  return {
    h1: p.h1,
    eyebrow: p.eyebrow ?? '',
    lead: p.lead ?? '',
    blocks: Object.fromEntries((p.blocks ?? []).map((b) => [b.key, b.text])),
    sections: p.sections.map(toSectionText),
    cta: { label: p.primaryCta?.label ?? '', href: p.primaryCta?.href ?? '' },
    parts: (p.parts ?? []).map((x) => ({ key: x.key, show: !x.hidden })),
  };
}

const INTERNAL = /^\/(?:[a-z0-9-]{1,40}\/)?$/;

/** Link targets offered in this page: public pages of the same site, plus other links the page has in the content files. */
export function allowedItemLinks(brand: BrandId, p: PageContent): string[] {
  const own = p.sections.flatMap((s) => [...('links' in s ? s.links ?? [] : []), ...(s.type === 'cards' || s.type === 'steps' ? s.items : [])].flatMap((i) => (i.href ? [i.href] : [])));
  if (p.primaryCta) own.push(p.primaryCta.href);
  return [...new Set([...getPages(brand).filter((x) => x.indexing !== 'private').map((x) => routePath(x.slug)), ...own])];
}

/** Texts saved by 1.2.0 have no links, button or parts: take them from the content files. */
function upgrade(v: unknown, p: PageContent): unknown {
  if (!v || typeof v !== 'object') return v;
  const t = v as Partial<PageText>;
  const seed = getPageText(p);
  return {
    ...t,
    cta: t.cta ?? seed.cta,
    parts: t.parts ?? seed.parts,
    sections: Array.isArray(t.sections)
      ? t.sections.map((s, i) => {
          const d = seed.sections[i];
          return s && typeof s === 'object' && !('links' in s) && ['cards', 'local', 'resources'].includes(s.type) ? { ...(s as object), links: d && d.type === s.type && 'links' in d ? d.links : [] } : s;
        })
      : t.sections,
  };
}

/**
 * Schema for one page: the generic shape plus the rules of this page. A link to a page that does not exist (any more)
 * is syntactically fine here — pages can be created in the admin — and is dropped by `resolveSite`.
 */
export function pageTextSchema(brand: BrandId, p: PageContent) {
  const allowed = new Set(allowedItemLinks(brand, p));
  const isPrivate = new Set(getPages(brand).filter((x) => x.indexing === 'private').map((x) => routePath(x.slug)));
  const linkOk = (href: string) => allowed.has(href) || (INTERNAL.test(href) && !isPrivate.has(href));
  const blockKeys = (p.blocks ?? []).map((b) => b.key);
  const types = new Set<string>([...addableSections(p), ...p.sections.map((s) => s.type)]);
  return z.preprocess((v) => upgrade(v, p), pageText.superRefine((t, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    const LINK = 'Link must point to a page of this website';
    if (p.custom && !t.sections.length) issue(['sections'], 'Add at least one section');
    for (const k of blockKeys) if (!Object.hasOwn(t.blocks, k)) issue(['blocks', k], 'Required');
    for (const k of Object.keys(t.blocks)) if (!blockKeys.includes(k)) issue(['blocks', k], 'Unknown text block');
    const parts = (p.parts ?? []).map((x) => x.key);
    if (t.parts.map((x) => x.key).sort().join() !== [...parts].sort().join()) issue(['parts'], 'The page layout has changed since this text was written. Reload the page and edit again.');
    if (Boolean(t.cta.label) !== Boolean(t.cta.href)) issue(['cta', t.cta.label ? 'href' : 'label'], 'Fill in both the button text and its link, or neither');
    if (t.cta.href && !linkOk(t.cta.href)) issue(['cta', 'href'], LINK);
    t.sections.forEach((s, i) => {
      if (!types.has(s.type)) issue(['sections', i], 'This kind of section cannot be used on this page');
      if (SINGLE_SECTIONS.includes(s.type) && t.sections.findIndex((x) => x.type === s.type) !== i) issue(['sections', i], 'This kind of section can be on a page only once');
      if ('links' in s) s.links.forEach((l, j) => { if (!linkOk(l.href)) issue(['sections', i, 'links', j, 'href'], LINK); });
      if (s.type === 'cards' || s.type === 'steps') s.items.forEach((it, j) => { if (it.href && !linkOk(it.href)) issue(['sections', i, 'items', j, 'href'], LINK); });
    });
  }));
}

/** Turns a validation path into words an editor understands, e.g. "Section 2, item 3, title". */
export function describePath(path: PropertyKey[]): string {
  const names: Record<string, string> = { h1: 'Main heading', eyebrow: 'small heading', lead: 'Introduction', heading: 'heading', intro: 'introduction', title: 'title', body: 'text', q: 'question', a: 'answer', href: 'link', kicker: 'label', label: 'text', cta: 'Button under the introduction' };
  const out: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const k = path[i]!;
    if (k === 'sections' && typeof path[i + 1] === 'number') out.push(`Section ${Number(path[++i]) + 1}`);
    else if (k === 'items' && typeof path[i + 1] === 'number') out.push(`item ${Number(path[++i]) + 1}`);
    else if (k === 'links' && typeof path[i + 1] === 'number') out.push(`link ${Number(path[++i]) + 1}`);
    else if (k === 'body' && typeof path[i + 1] === 'number') out.push(`paragraph ${Number(path[++i]) + 1}`);
    else if (k === 'blocks' && path[i + 1] !== undefined) out.push(`Page block “${String(path[++i])}”`);
    else out.push(names[String(k)] ?? String(k));
  }
  return out.join(', ');
}

function toSection(x: SectionText): Section {
  const o = (s: string) => s || undefined;
  return {
    ...x,
    ...('eyebrow' in x ? { eyebrow: o(x.eyebrow) } : {}),
    ...('intro' in x && x.type !== 'map' && x.type !== 'cost-split' ? { intro: o(x.intro) } : {}),
    ...('links' in x ? { links: x.links.length ? x.links : undefined } : {}),
    ...(x.type === 'cards' || x.type === 'steps' ? { items: x.items.map((it) => ({ ...it, kicker: o(it.kicker), href: o(it.href) })) } : {}),
  } as Section;
}

/** Lay validated copy over the page; route, media slots and SEO stay as they are. */
export function applyPageText(p: PageContent, t: PageText): PageContent {
  const label = new Map((p.parts ?? []).map((x) => [x.key, x.label]));
  return {
    ...p,
    h1: t.h1,
    eyebrow: t.eyebrow || undefined,
    lead: t.lead || undefined,
    primaryCta: hasHeroButton(p) ? (t.cta.label ? { href: t.cta.href, label: t.cta.label } : undefined) : p.primaryCta,
    reviewed: t.edited && t.edited > p.reviewed ? t.edited : p.reviewed,
    blocks: p.blocks?.map((b) => ({ ...b, text: t.blocks[b.key] ?? b.text })),
    parts: p.parts && t.parts.map((x) => ({ key: x.key, label: label.get(x.key) ?? x.key, ...(x.show ? {} : { hidden: true }) })),
    sections: t.sections.map(toSection),
  };
}

/** Remove links to pages of this site that are not public (deleted, hidden or never published). */
export function dropDeadLinks(p: PageContent, exists: (href: string) => boolean): PageContent {
  const live = (l: LinkItem[] | undefined) => l?.filter((x) => exists(x.href));
  return {
    ...p,
    primaryCta: p.primaryCta && exists(p.primaryCta.href) ? p.primaryCta : undefined,
    sections: p.sections.map((s): Section => {
      const n = 'links' in s && s.links ? { ...s, links: live(s.links) } : s;
      return n.type === 'cards' || n.type === 'steps' ? { ...n, items: n.items.map((i) => (i.href && !exists(i.href) ? { ...i, href: undefined } : i)) } : n;
    }),
  };
}

/** Text of a fixed layout block. Throws in development/tests if the content file lacks it. */
export function blockText(p: PageContent, key: string): string {
  const b = p.blocks?.find((x) => x.key === key);
  if (!b) throw new Error(`Page "${p.slug || 'home'}" has no text block "${key}"`);
  return b.text;
}
