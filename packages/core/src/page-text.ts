import { z } from 'zod';
import type { BrandId, PageContent, Section } from './types.ts';
import { getPages, routePath } from './routes.ts';

/**
 * Admin-editable page copy. One value per page holds every visible text, so a page is drafted, previewed and
 * published as a whole. Layout stays in code: the list of sections and their types is fixed, list items
 * (cards, steps, FAQ, checklist, paragraphs) can be added, removed and reordered.
 * Values are plain text — React escapes them, HTML is never interpreted.
 */
export const PAGE_TEXT_LIMITS = { eyebrow: 80, h1: 100, heading: 140, lead: 500, body: 3000, items: 40 } as const;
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

const sectionText = z.discriminatedUnion('type', [
  z.object({ type: z.literal('cards'), eyebrow, heading, intro: opt(L.lead), items }),
  z.object({ type: z.literal('steps'), eyebrow, heading, items }),
  z.object({ type: z.literal('faq'), eyebrow, heading, intro: opt(L.lead), items: list(z.object({ q: req(200), a: req(L.body) })) }),
  z.object({ type: z.literal('local'), eyebrow, heading, body: req(L.body) }),
  z.object({ type: z.literal('prose'), heading, body: list(req(L.body)) }),
  z.object({ type: z.literal('resources'), eyebrow, heading, body: list(req(L.body)) }),
  z.object({ type: z.literal('checklist'), eyebrow, heading, intro: opt(L.lead), items: list(req(300)) }),
  z.object({ type: z.literal('cost-split'), heading, intro: req(L.lead) }),
  z.object({ type: z.literal('map'), heading, intro: req(L.lead) }),
  z.object({ type: z.literal('planner-cta'), eyebrow, heading, body: req(L.lead) }),
]);

export type SectionText = z.infer<typeof sectionText>;
export type ItemText = z.infer<typeof item>;

const pageText = z.object({
  h1: req(L.h1),
  eyebrow,
  lead: opt(L.lead),
  /** Fixed layout texts of the page (home page blocks …), by block key. */
  blocks: z.record(z.string(), req(L.body)),
  sections: z.array(sectionText),
  /** Date of the last edit; becomes the page's "last reviewed"/lastmod date. */
  edited: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type PageText = z.infer<typeof pageText>;

const slugKey = (p: PageContent) => p.slug || 'home';
export const pageTextKey = (brand: BrandId, p: PageContent) => `page.${brand}.${slugKey(p)}.text`;

function toSectionText(s: Section): SectionText {
  const base = { eyebrow: ('eyebrow' in s && s.eyebrow) || '', heading: s.heading };
  switch (s.type) {
    case 'cards':
      return { type: s.type, ...base, intro: s.intro ?? '', items: s.items.map((i) => ({ kicker: i.kicker ?? '', title: i.title, body: i.body, href: i.href ?? '' })) };
    case 'steps':
      return { type: s.type, ...base, items: s.items.map((i) => ({ kicker: i.kicker ?? '', title: i.title, body: i.body, href: i.href ?? '' })) };
    case 'faq':
      return { type: s.type, ...base, intro: s.intro ?? '', items: s.items.map((i) => ({ q: i.q, a: i.a })) };
    case 'local':
    case 'planner-cta':
      return { type: s.type, ...base, body: s.body };
    case 'prose':
      return { type: s.type, heading: s.heading, body: [...s.body] };
    case 'resources':
      return { type: s.type, ...base, body: [...s.body] };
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
  };
}

/** Link targets an item may use: public pages of the same site, plus external links already present in this page. */
export function allowedItemLinks(brand: BrandId, p: PageContent): string[] {
  const own = p.sections.flatMap((s) => (s.type === 'cards' || s.type === 'steps' ? s.items.flatMap((i) => (i.href ? [i.href] : [])) : []));
  return [...new Set([...getPages(brand).filter((x) => x.indexing !== 'private').map((x) => routePath(x.slug)), ...own])];
}

/** Schema for one page: the generic shape plus "matches this page's layout". */
export function pageTextSchema(brand: BrandId, p: PageContent) {
  const links = new Set(allowedItemLinks(brand, p));
  const blockKeys = (p.blocks ?? []).map((b) => b.key);
  return pageText.superRefine((t, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    if (t.sections.length !== p.sections.length || t.sections.some((s, i) => s.type !== p.sections[i]!.type)) issue(['sections'], 'The page layout has changed since this text was written. Reload the page and edit again.');
    for (const k of blockKeys) if (!Object.hasOwn(t.blocks, k)) issue(['blocks', k], 'Required');
    for (const k of Object.keys(t.blocks)) if (!blockKeys.includes(k)) issue(['blocks', k], 'Unknown text block');
    t.sections.forEach((s, i) => {
      if (s.type !== 'cards' && s.type !== 'steps') return;
      s.items.forEach((it, j) => {
        if (it.href && !links.has(it.href)) issue(['sections', i, 'items', j, 'href'], 'Link must point to a page of this website');
      });
    });
  });
}

/** Turns a validation path into words an editor understands, e.g. "Section 2, item 3, title". */
export function describePath(path: PropertyKey[]): string {
  const names: Record<string, string> = { h1: 'Main heading', eyebrow: 'small heading', lead: 'Introduction', heading: 'heading', intro: 'introduction', title: 'title', body: 'text', q: 'question', a: 'answer', href: 'link', kicker: 'label' };
  const out: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const k = path[i]!;
    if (k === 'sections' && typeof path[i + 1] === 'number') out.push(`Section ${Number(path[++i]) + 1}`);
    else if (k === 'items' && typeof path[i + 1] === 'number') out.push(`item ${Number(path[++i]) + 1}`);
    else if (k === 'body' && typeof path[i + 1] === 'number') out.push(`paragraph ${Number(path[++i]) + 1}`);
    else if (k === 'blocks' && path[i + 1] !== undefined) out.push(`Page block “${String(path[++i])}”`);
    else out.push(names[String(k)] ?? String(k));
  }
  return out.join(', ');
}

/** Lay validated copy over the page; links, media slots, SEO and structure stay as defined in code. */
export function applyPageText(p: PageContent, t: PageText): PageContent {
  const o = (s: string) => s || undefined;
  return {
    ...p,
    h1: t.h1,
    eyebrow: o(t.eyebrow),
    lead: o(t.lead),
    reviewed: t.edited && t.edited > p.reviewed ? t.edited : p.reviewed,
    blocks: p.blocks?.map((b) => ({ ...b, text: t.blocks[b.key] ?? b.text })),
    sections: p.sections.map((s, i): Section => {
      const x = t.sections[i];
      if (!x || x.type !== s.type) return s;
      const c = {
        ...x,
        ...('eyebrow' in x ? { eyebrow: o(x.eyebrow) } : {}),
        ...('intro' in x && x.type !== 'map' && x.type !== 'cost-split' ? { intro: o(x.intro) } : {}),
        ...(x.type === 'cards' || x.type === 'steps' ? { items: x.items.map((it) => ({ ...it, kicker: o(it.kicker), href: o(it.href) })) } : {}),
      };
      return { ...s, ...c } as Section;
    }),
  };
}

/** Text of a fixed layout block. Throws in development/tests if the content file lacks it. */
export function blockText(p: PageContent, key: string): string {
  const b = p.blocks?.find((x) => x.key === key);
  if (!b) throw new Error(`Page "${p.slug || 'home'}" has no text block "${key}"`);
  return b.text;
}
