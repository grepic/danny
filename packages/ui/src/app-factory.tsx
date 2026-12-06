import 'server-only';
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { buildJsonLd, buildSeo, isRoutePublic, type BrandId, getPage } from '@destin/core';
import { getConsentCookie, getSiteData } from './site.ts';
import { Breadcrumbs, Footer, Header, PreviewBar, SkipLink, StickyCta } from './components/Chrome.tsx';
import { JsonLd } from './components/Blocks.tsx';
import { AlohaHome, RentBoatsHome } from './components/Home.tsx';
import { ArticleBody, CompareBody, ContactBody, FleetBody, GalleryBody, LegalBody, PlanBody, RatesBody, SearchBody, ServiceBody, type SearchParams } from './components/Pages.tsx';
import { DesignSystemBody } from './components/DesignSystem.tsx';
import { ConsentManager, Tracker } from './client/index.ts';

type PageProps = { params: Promise<{ slug?: string[] }>; searchParams: Promise<SearchParams> };

function slugOf(parts: string[] | undefined): string | null {
  if (!parts || parts.length === 0) return '';
  if (parts.length !== 1 || !/^[a-z0-9-]{1,40}$/.test(parts[0]!)) return null;
  return parts[0]!;
}

export function createSite(brand: BrandId) {
  async function load(parts: string[] | undefined) {
    const slug = slugOf(parts);
    if (slug === null) return null;
    const site = await getSiteData(brand);
    const page = site.pages.find((p) => p.slug === slug);
    if (!page || !isRoutePublic(page, site.cfg)) return null;
    return { site, page };
  }

  async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const r = await load((await params).slug);
    if (!r) return { title: 'Page not found', robots: { index: false, follow: false } };
    const seo = buildSeo(brand, r.page, r.site.cfg);
    return {
      title: { absolute: seo.title },
      description: seo.description,
      alternates: { canonical: seo.canonical },
      robots: seo.robots,
      openGraph: seo.openGraph,
      twitter: seo.twitter,
    };
  }

  async function Page({ params, searchParams }: PageProps) {
    const r = await load((await params).slug);
    if (!r) notFound();
    const { site, page } = r;
    const sp = await searchParams;
    let body: React.ReactNode;
    switch (page.kind) {
      case 'home': body = brand === 'aloha' ? <AlohaHome site={site} page={page} /> : <RentBoatsHome site={site} page={page} />; break;
      case 'fleet': body = <FleetBody site={site} page={page} />; break;
      case 'service': body = <ServiceBody site={site} page={page} />; break;
      case 'rates': body = <RatesBody site={site} page={page} />; break;
      case 'compare': body = <CompareBody site={site} page={page} />; break;
      case 'plan': body = <PlanBody site={site} page={page} params={sp} />; break;
      case 'gallery': body = <GalleryBody site={site} page={page} />; break;
      case 'contact': body = <ContactBody site={site} page={page} params={sp} />; break;
      case 'search': body = <SearchBody site={site} page={page} params={sp} />; break;
      case 'legal': body = <LegalBody site={site} page={page} />; break;
      case 'components': body = <DesignSystemBody site={site} page={page} />; break;
      default: body = <ArticleBody site={site} page={page} />;
    }
    const sticky = page.kind === 'home' || page.kind === 'service' || page.kind === 'fleet' || page.kind === 'rates';
    return (
      <>
        <JsonLd data={buildJsonLd(brand, page, site.cfg.siteUrl)} />
        <Breadcrumbs brand={brand} page={page} />
        <main id="main" tabIndex={-1} data-page={page.slug || 'home'} data-kind={page.kind} className={sticky ? 'has-sticky' : undefined}>
          {body}
        </main>
        {sticky && <StickyCta site={site} serviceId={page.kind === 'service' ? page.serviceId : undefined} />}
      </>
    );
  }

  async function Layout({ children, fontClass }: { children: React.ReactNode; fontClass?: string }) {
    const site = await getSiteData(brand);
    const consent = await getConsentCookie();
    await headers(); // ensure dynamic rendering so the CSP nonce is applied to framework scripts
    return (
      <html lang="en-US" className={fontClass} data-brand={brand} data-analytics-debug={site.cfg.deployEnv !== 'production' ? 'true' : undefined}>
        <body>
          <SkipLink />
          <PreviewBar site={site} />
          <Header site={site} />
          {children}
          <Footer site={site} />
          <ConsentManager ga4Id={site.cfg.ga4Id} crossDomains={site.cfg.analyticsCrossDomains} initialConsent={consent} />
          <Tracker />
        </body>
      </html>
    );
  }

  async function NotFound() {
    const site = await getSiteData(brand);
    const p = getPage(brand, '')!;
    return (
      <main id="main" tabIndex={-1} className="notfound wrap" data-page="404">
        <p className="eyebrow">404 / Lost at sea</p>
        <h1>Let’s get you back on course.</h1>
        <p className="lead">This page may have moved. Explore {brand === 'aloha' ? 'our pontoon rentals' : 'our experiences'} or contact the team.</p>
        <div className="actions">
          <a className="btn" href="/">Return home</a>
          <a className="btn btn--ghost" href="/fleet/">Explore experiences</a>
          <a className="btn btn--ghost" href="/search/">Search the site</a>
        </div>
        <p className="note">{site.brand.name} · {p.description}</p>
      </main>
    );
  }

  const viewport: Viewport = { themeColor: brand === 'aloha' ? '#123B39' : '#102B39', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

  const baseMetadata = (): Metadata => {
    const cfg = getSiteDataCfg(brand);
    return {
      metadataBase: new URL(cfg.siteUrl),
      applicationName: brand === 'aloha' ? 'Aloha Pontoon Rentals' : 'Rent Boats Destin FL',
      icons: {
        icon: [
          { url: '/assets/brand/favicon.svg', type: 'image/svg+xml' },
          { url: '/assets/brand/icon-32.png', sizes: '32x32', type: 'image/png' },
          { url: '/favicon.ico', sizes: 'any' },
        ],
        apple: [{ url: '/assets/brand/apple-touch-icon.png', sizes: '180x180' }],
      },
      manifest: '/manifest.webmanifest',
      formatDetection: { telephone: false },
    };
  };

  return { Page, generateMetadata, Layout, NotFound, viewport, baseMetadata };
}

import { getRuntimeConfig } from '@destin/core';
function getSiteDataCfg(brand: BrandId) {
  return getRuntimeConfig(brand);
}
