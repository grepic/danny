import type { BrandId, PageContent } from './types.ts';
import { getBrand } from './brands.ts';
import { absoluteUrl, isIndexable, routePath } from './routes.ts';
import type { RuntimeConfig } from './config.ts';

export interface SeoMeta {
  title: string;
  description: string;
  canonical: string;
  robots: { index: boolean; follow: boolean };
  openGraph: {
    type: 'website';
    url: string;
    siteName: string;
    title: string;
    description: string;
    locale: 'en_US';
    images: { url: string; width: 1200; height: 630; alt: string; type: 'image/jpeg' }[];
  };
  twitter: { card: 'summary_large_image'; title: string; description: string; images: { url: string; alt: string }[] };
}

export function buildSeo(brandId: BrandId, page: PageContent, cfg: RuntimeConfig): SeoMeta {
  const brand = getBrand(brandId);
  const url = absoluteUrl(cfg.siteUrl, routePath(page.slug));
  const image = absoluteUrl(cfg.siteUrl, page.ogImage);
  const index = isIndexable(page, cfg);
  return {
    title: page.title,
    description: page.description,
    canonical: url,
    robots: { index, follow: index },
    openGraph: {
      type: 'website',
      url,
      siteName: brand.name,
      title: page.title,
      description: page.description,
      locale: 'en_US',
      images: [{ url: image, width: 1200, height: 630, alt: page.ogImageAlt, type: 'image/jpeg' }],
    },
    twitter: { card: 'summary_large_image', title: page.title, description: page.description, images: [{ url: image, alt: page.ogImageAlt }] },
  };
}

export function robotsTxt(cfg: RuntimeConfig): string {
  if (!cfg.indexingEnabled) {
    return ['# Indexing is disabled until the release gate passes and the owner approves launch.', 'User-agent: *', 'Disallow: /', ''].join('\n');
  }
  // Pages that must stay out of the index say so themselves (noindex); blocking them here would hide that from crawlers.
  return ['User-agent: *', 'Allow: /', 'Disallow: /api/', '', `Sitemap: ${cfg.siteUrl}/sitemap.xml`, ''].join('\n');
}
