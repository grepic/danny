import type { Brand, BrandId, PageContent } from './types.ts';
import { getBrand } from './brands.ts';
import { getOperator, getService, operators } from './catalog.ts';
import { parseOpeningHours } from './hours.ts';
import { absoluteUrl, breadcrumbTrail, routePath } from './routes.ts';

type Node = Record<string, unknown>;

/** Facts may only enter structured data when they have a published or approved source; disputed ones wait for the owner. */
function usable<T>(f: { value: T | null; status: string }): T | null {
  return f.value !== null && (f.status === 'approved' || f.status === 'published-unverified') ? f.value : null;
}

export function orgId(siteUrl: string): string {
  return `${siteUrl}/#organization`;
}

function organizationNode(brand: Brand, siteUrl: string): Node {
  const node: Node = {
    '@type': brand.schemaType,
    '@id': orgId(siteUrl),
    name: brand.name,
    url: `${siteUrl}/`,
    logo: { '@type': 'ImageObject', url: absoluteUrl(siteUrl, '/assets/brand/logo-horizontal-color.png') },
    description: brand.description,
  };
  const legalName = usable(brand.legalName);
  if (legalName) node.legalName = legalName;
  const phone = usable(brand.phone);
  if (phone) node.telephone = phone;
  const email = usable(brand.email);
  if (email) node.email = email;
  const address = usable(brand.address);
  if (address) node.address = { '@type': 'PostalAddress', ...address };
  if (brand.schemaType === 'LocalBusiness') {
    const hours = brand.openingHours.status === 'approved' && brand.openingHours.value ? parseOpeningHours(brand.openingHours.value) : null;
    if (hours) node.openingHoursSpecification = hours.map((h) => ({ '@type': 'OpeningHoursSpecification', ...h }));
    node.areaServed = { '@type': 'City', name: 'Destin, Florida' };
    node.image = absoluteUrl(siteUrl, '/assets/social/google-business-cover.jpg');
  }
  return node;
}

function operatorNode(id: keyof typeof operators): Node {
  const op = getOperator(id);
  const node: Node = { '@type': 'Organization', name: op.name };
  const site = usable(op.website);
  if (site) {
    node.url = site;
    node['@id'] = `${site.replace(/\/+$/, '')}/#organization`;
  }
  return node;
}

/** `brand` is the resolved brand of the site, so search engines read the same phone, e-mail and hours as visitors. */
export function buildJsonLd(brandId: BrandId, page: PageContent, siteUrl: string, brand: Brand = getBrand(brandId)): Node {
  const pageUrl = absoluteUrl(siteUrl, routePath(page.slug));
  const graph: Node[] = [
    organizationNode(brand, siteUrl),
    {
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      url: `${siteUrl}/`,
      name: brand.name,
      publisher: { '@id': orgId(siteUrl) },
      inLanguage: 'en-US',
    },
    {
      '@type': page.kind === 'contact' ? 'ContactPage' : page.kind === 'search' ? 'SearchResultsPage' : 'WebPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: page.title,
      description: page.description,
      isPartOf: { '@id': `${siteUrl}/#website` },
      about: { '@id': orgId(siteUrl) },
      inLanguage: 'en-US',
      dateModified: page.reviewed,
      primaryImageOfPage: { '@type': 'ImageObject', url: absoluteUrl(siteUrl, page.ogImage), width: 1200, height: 630 },
      ...(page.slug ? { breadcrumb: { '@id': `${pageUrl}#breadcrumb` } } : {}),
    },
  ];
  if (page.slug) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${pageUrl}#breadcrumb`,
      itemListElement: breadcrumbTrail(brandId, page).map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: absoluteUrl(siteUrl, c.path),
      })),
    });
  }
  if (page.kind === 'service' && page.serviceId) {
    const s = getService(page.serviceId);
    const provider = s.operatorId === 'aloha' && brandId === 'aloha' ? { '@id': orgId(siteUrl) } : operatorNode(s.operatorId);
    // No Offer/price: pricing is not published. No AggregateRating: no verified reviews.
    graph.push({
      '@type': 'Service',
      '@id': `${pageUrl}#service`,
      name: s.name,
      serviceType: s.name,
      description: s.summary,
      provider,
      areaServed: { '@type': 'City', name: 'Destin, Florida' },
      url: pageUrl,
      ...(brandId === 'rent-boats' ? { broker: { '@id': orgId(siteUrl) } } : {}),
    });
  }
  const faq = page.sections.find((s) => s.type === 'faq');
  if (faq && faq.type === 'faq' && page.slug === 'faq') {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${pageUrl}#faq`,
      mainEntity: faq.items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

/** Serialize for a <script type="application/ld+json"> tag, escaping "<" to prevent script injection. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
