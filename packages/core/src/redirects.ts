import type { BrandId } from './types.ts';
import { getPages, routePath } from './routes.ts';

export interface RedirectRule {
  source: string;
  destination: string;
  permanent: true;
  status: 'implemented-from-v0.21-filenames' | 'candidate-verify-with-search-console';
}

/**
 * Permanent (308) redirects from the v0.21 static filenames to clean routes, plus
 * legacy URLs that are known from public evidence. The complete legacy inventory must
 * be verified with Search Console / server logs before launch (see OPEN-ISSUES.md).
 * Every destination is a final 200 route — no chains.
 */
export function getRedirects(brand: BrandId): RedirectRule[] {
  const rules: RedirectRule[] = [{ source: '/index.html', destination: '/', permanent: true, status: 'implemented-from-v0.21-filenames' }];
  for (const p of getPages(brand)) {
    if (!p.slug) continue;
    rules.push({ source: `/${p.slug}.html`, destination: routePath(p.slug), permanent: true, status: 'implemented-from-v0.21-filenames' });
  }
  rules.push({ source: '/404.html', destination: '/', permanent: true, status: 'implemented-from-v0.21-filenames' });
  if (brand === 'rent-boats') {
    // Linked from the v0.21 source as the partner fleet page on the live site.
    rules.push({ source: '/boatrentals', destination: '/fleet/', permanent: true, status: 'candidate-verify-with-search-console' });
  }
  return rules;
}
