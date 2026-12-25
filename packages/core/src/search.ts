import type { BrandId, PageContent, Section } from './types.ts';
import { getPages, routePath } from './routes.ts';

export interface SearchDoc {
  path: string;
  title: string;
  heading: string;
  description: string;
  text: string;
  kind: PageContent['kind'];
}

function sectionText(s: Section): string {
  switch (s.type) {
    case 'cards':
    case 'steps':
      return [s.heading, 'intro' in s ? s.intro ?? '' : '', ...s.items.map((i) => `${i.title} ${i.body}`)].join(' ');
    case 'faq':
      return [s.heading, ...s.items.map((i) => `${i.q} ${i.a}`)].join(' ');
    case 'local':
      return `${s.heading} ${s.body}`;
    case 'prose':
    case 'resources':
      return `${s.heading} ${s.body.join(' ')}`;
    case 'checklist':
      return `${s.heading} ${s.items.join(' ')}`;
    case 'cost-split':
    case 'map':
      return `${s.heading} ${s.intro}`;
    case 'planner-cta':
      return '';
  }
}

/** Pass the resolved pages so edited copy is searchable and hidden pages are not. */
export function buildSearchIndex(brand: BrandId, pages: PageContent[] = getPages(brand)): SearchDoc[] {
  return pages
    .filter((p) => p.indexing !== 'private' && p.kind !== 'search')
    .map((p) => ({
      path: routePath(p.slug),
      title: p.breadcrumb === 'Home' ? 'Home' : p.breadcrumb,
      heading: p.h1,
      description: p.description,
      text: [p.lead ?? '', ...(p.keywords ?? []), ...(p.blocks ?? []).map((b) => b.text.replace(/\*/g, '')), ...p.sections.map(sectionText)].join(' '),
      kind: p.kind,
    }));
}

function normalize(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s-]/g, ' ');
}

export interface SearchHit extends SearchDoc {
  score: number;
  snippet: string;
}

export function searchDocs(index: SearchDoc[], rawQuery: string, limit = 20): SearchHit[] {
  const q = normalize(rawQuery.slice(0, 100)).trim();
  if (q.length < 2) return [];
  const terms = q.split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return [];
  const hits: SearchHit[] = [];
  for (const d of index) {
    const title = normalize(`${d.title} ${d.heading}`);
    const desc = normalize(d.description);
    const body = normalize(d.text);
    let score = 0;
    let matchedAll = true;
    for (const t of terms) {
      const s = (title.includes(t) ? 6 : 0) + (desc.includes(t) ? 3 : 0) + (body.includes(t) ? 1 : 0);
      if (!s) matchedAll = false;
      score += s;
    }
    if (!matchedAll || !score) continue;
    const plain = d.text;
    const idx = normalize(plain).indexOf(terms[0]!);
    const snippet = idx >= 0 ? (idx > 60 ? '…' : '') + plain.slice(Math.max(0, idx - 60), idx + 140).trim() + '…' : d.description;
    hits.push({ ...d, score, snippet });
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
