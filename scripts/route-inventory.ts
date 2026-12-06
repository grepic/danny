/** Generates ROUTE-INVENTORY.csv from the route manifest (single source of truth). */
import { writeFile } from 'node:fs/promises';
import { getPages, routePath, getRedirects, brands } from '../packages/core/src/index.ts';

const rows = [['brand', 'v0.21_source_file', 'new_route', 'page_kind', 'indexing_policy', 'production_canonical', 'legacy_redirect', 'features', 'status']];
const FEATURES: Record<string, string> = {
  home: 'hero; quick planner (GET); service cards; dining referral; steps; local info; sticky CTA',
  fleet: 'filter/search/sort (progressive); save; empty state',
  service: 'facts with verification status; booking panel (FareHarbor handoff); gallery lightbox; share; save; planner CTA',
  rates: 'operator rate links; booking FAQ; cost-split calculator',
  compare: 'column toggles; empty state; booking handoff',
  plan: 'planner: Destin-time date rules, published-capacity checks, quote split, gated handoff; works without JS',
  guide: 'cards; persistent checklist',
  article: 'content sections; FAQ accordions; resources; on-request map',
  gallery: 'approved media gallery + lightbox; honest empty state',
  contact: 'contact details; server-validated enquiry form (JS + no-JS); on-request map',
  search: 'server-side search with snippets and empty state',
  legal: 'legal draft with legal nav; noindex until approved',
  components: 'private design system (404 in production)',
};
for (const b of ['aloha', 'rent-boats'] as const) {
  const redirects = getRedirects(b);
  for (const p of getPages(b)) {
    const path = routePath(p.slug);
    const src = p.slug ? `${p.slug}.html` : 'index.html';
    const canonical = p.indexing === 'candidate' || p.indexing === 'legal-pending' ? `${brands[b].productionUrl}${path}` : '(none — noindex)';
    rows.push([b, src, path, p.kind, p.indexing, canonical, redirects.find((r) => r.destination === path && r.source.endsWith('.html'))?.source ?? '', FEATURES[p.kind] ?? '', 'implemented; content approval pending']);
  }
  rows.push([b, '404.html', '(any unknown path)', 'not-found', 'utility', '(none — 404 status)', '/404.html → /', 'helpful 404 with navigation', 'implemented']);
}
rows.push(['rent-boats', '(live site) /boatrentals/', '/fleet/', 'redirect', '-', '-', '/boatrentals → /fleet/', 'legacy URL referenced in v0.21 source', 'candidate — verify with Search Console']);
const csv = rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n') + '\n';
await writeFile('ROUTE-INVENTORY.csv', csv);
console.log(`ROUTE-INVENTORY.csv: ${rows.length - 1} rows`);
