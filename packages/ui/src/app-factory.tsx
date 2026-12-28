import 'server-only';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactElement, ReactNode } from 'react';
import { buildJsonLd, buildSeo, getPage, isRoutePublic, labelGroup, routePath, type BrandId, type PageContent, type SeoMeta } from '@destin/core';
import { inMaintenance, RETRY_AFTER } from './maintenance.ts';
import { getSiteData, type SiteData } from './site.ts';
import { Breadcrumbs, Footer, Header, PreviewBar, SkipLink, StickyCta } from './components/Chrome.tsx';
import { JsonLd } from './components/Blocks.tsx';
import { AlohaHome, RentBoatsHome } from './components/Home.tsx';
import { ArticleBody, CompareBody, ContactBody, FleetBody, GalleryBody, LegalBody, PlanBody, RatesBody, SearchBody, ServiceBody, type SearchParams } from './components/Pages.tsx';
import { DesignSystemBody } from './components/DesignSystem.tsx';
import { Consent } from './components/Widgets.tsx';

/**
 * Public pages are finished HTML documents: rendered here, cacheable, with one stylesheet and one small deferred script.
 * They are sent by a route handler instead of page.tsx because Next.js would add its browser runtime (about 180 kB of
 * JavaScript) and a second copy of the content to every page.
 */

/** Browsers always ask whether a page changed (304 when not); a shared cache may answer for a minute by itself. */
export const PAGE_CACHE = 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';
const NO_CACHE = 'private, no-store';
/** Pages whose content depends on the query string (planner answers, form result, search). */
const QUERY_KINDS = new Set(['plan', 'contact', 'search']);

interface Assets { js: string; css: string; fonts: string[] }
let assets: Assets | undefined;
function getAssets(): Assets {
  if (assets && process.env.NODE_ENV === 'production') return assets;
  return (assets = JSON.parse(readFileSync(join(process.cwd(), 'public/assets/build/manifest.json'), 'utf8')) as Assets);
}

function slugOf(parts: string[] | undefined): string | null {
  if (!parts || parts.length === 0) return '';
  if (parts.length !== 1 || !/^[a-z0-9-]{1,40}$/.test(parts[0]!)) return null;
  return parts[0]!;
}

function Head({ brand, title, seo }: { brand: BrandId; title: string; seo: SeoMeta | null }) {
  const a = getAssets();
  const og = seo?.openGraph;
  return (
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      <title>{title}</title>
      {a.fonts.map((f) => <link key={f} rel="preload" href={`/assets/build/${f}`} as="font" type="font/woff2" crossOrigin="" />)}
      <link rel="stylesheet" href={`/assets/build/${a.css}`} />
      <script type="module" src={`/assets/build/${a.js}`} />
      {seo && <meta name="description" content={seo.description} />}
      <meta name="robots" content={seo ? `${seo.robots.index ? 'index' : 'noindex'}, ${seo.robots.follow ? 'follow' : 'nofollow'}` : 'noindex, nofollow'} />
      {seo && <link rel="canonical" href={seo.canonical} />}
      <meta name="application-name" content={brand === 'aloha' ? 'Aloha Pontoon Rentals' : 'Rent Boats Destin FL'} />
      <meta name="theme-color" content={brand === 'aloha' ? '#123B39' : '#102B39'} />
      <meta name="format-detection" content="telephone=no" />
      {og && (
        <>
          <meta property="og:type" content={og.type} />
          <meta property="og:url" content={og.url} />
          <meta property="og:site_name" content={og.siteName} />
          <meta property="og:title" content={og.title} />
          <meta property="og:description" content={og.description} />
          <meta property="og:locale" content={og.locale} />
          {og.images.map((i) => (
            <PropertyList key={i.url} prefix="og:image" values={[['', i.url], [':width', i.width], [':height', i.height], [':alt', i.alt], [':type', i.type]]} />
          ))}
        </>
      )}
      {seo && (
        <>
          <meta name="twitter:card" content={seo.twitter.card} />
          <meta name="twitter:title" content={seo.twitter.title} />
          <meta name="twitter:description" content={seo.twitter.description} />
          <meta name="twitter:image" content={seo.twitter.images[0]!.url} />
          <meta name="twitter:image:alt" content={seo.twitter.images[0]!.alt} />
        </>
      )}
      <link rel="icon" href="/favicon.ico" sizes="any" />
      <link rel="icon" href="/assets/brand/icon-32.png" sizes="32x32" type="image/png" />
      <link rel="icon" href="/assets/brand/favicon.svg" type="image/svg+xml" />
      <link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png" sizes="180x180" />
      <link rel="manifest" href="/manifest.webmanifest" />
    </head>
  );
}

const PropertyList = ({ prefix, values }: { prefix: string; values: [string, string | number][] }) => values.map(([k, v]) => <meta key={k} property={prefix + k} content={String(v)} />);

function Document({ site, title, seo, path, children }: { site: SiteData; title: string; seo: SeoMeta | null; path: string; children: ReactNode }) {
  return (
    <html lang="en-US" data-brand={site.brand.id} data-analytics-debug={site.cfg.deployEnv !== 'production' ? 'true' : undefined}>
      <Head brand={site.brand.id} title={title} seo={seo} />
      <body>
        <SkipLink />
        <PreviewBar site={site} />
        <Header site={site} path={path} />
        {children}
        <Footer site={site} />
        <Consent cfg={site.cfg} />
      </body>
    </html>
  );
}

function NotFound({ site }: { site: SiteData }) {
  const t = labelGroup(site.labels, 'lost');
  return (
    <main id="main" tabIndex={-1} className="notfound wrap" data-page="404">
      <p className="eyebrow">{t.eyebrow}</p>
      <h1>{t.heading}</h1>
      <p className="lead">{t.lead}</p>
      <div className="actions">
        <a className="btn" href="/">{t.home}</a>
        <a className="btn btn--ghost" href="/fleet/">{t.fleet}</a>
        <a className="btn btn--ghost" href="/search/">{t.search}</a>
      </div>
      <p className="note">{site.brand.name} · {getPage(site.brand.id, '')!.description}</p>
    </main>
  );
}

/** Sent with status 503, so search engines keep the pages they know. */
function Maintenance({ site }: { site: SiteData }) {
  const t = labelGroup(site.labels, 'pause');
  return (
    <main id="main" tabIndex={-1} className="notfound wrap" data-page="maintenance">
      <h1>{t.heading}</h1>
      <p className="lead">{t.lead}</p>
    </main>
  );
}

function Body(site: SiteData, page: PageContent, sp: SearchParams): ReactElement {
  switch (page.kind) {
    case 'home': return site.brand.id === 'aloha' ? <AlohaHome site={site} page={page} /> : <RentBoatsHome site={site} page={page} />;
    case 'fleet': return <FleetBody site={site} page={page} />;
    case 'service': return <ServiceBody site={site} page={page} />;
    case 'rates': return <RatesBody site={site} page={page} />;
    case 'compare': return <CompareBody site={site} page={page} />;
    case 'plan': return <PlanBody site={site} page={page} params={sp} />;
    case 'gallery': return <GalleryBody site={site} page={page} photos={site.gallery} />;
    case 'contact': return <ContactBody site={site} page={page} params={sp} />;
    case 'search': return <SearchBody site={site} page={page} params={sp} />;
    case 'legal': return <LegalBody site={site} page={page} />;
    case 'components': return <DesignSystemBody site={site} page={page} />;
    default: return <ArticleBody site={site} page={page} />;
  }
}

export function createSite(brand: BrandId) {
  async function render(site: SiteData, page: PageContent | undefined, sp: SearchParams, paused: boolean): Promise<string> {
    const { renderToStaticMarkup } = await import('react-dom/server');
    if (paused) return renderToStaticMarkup(<Document site={site} title={site.labels['pause.heading']!} seo={null} path=""><Maintenance site={site} /></Document>);
    if (!page) return renderToStaticMarkup(<Document site={site} title="Page not found" seo={null} path=""><NotFound site={site} /></Document>);
    const seo = buildSeo(brand, page, site.cfg);
    const sticky = page.kind === 'home' || page.kind === 'service' || page.kind === 'fleet' || page.kind === 'rates';
    return renderToStaticMarkup(
      <Document site={site} title={seo.title} seo={seo} path={routePath(page.slug)}>
        <JsonLd data={buildJsonLd(brand, page, site.cfg.siteUrl, site.brand)} />
        <Breadcrumbs brand={brand} page={page} />
        <main id="main" tabIndex={-1} data-page={page.slug || 'home'} data-kind={page.kind} className={sticky ? 'has-sticky' : undefined}>
          {Body(site, page, sp)}
        </main>
        {sticky && <StickyCta site={site} serviceId={page.kind === 'service' ? page.serviceId : undefined} />}
      </Document>,
    );
  }

  return async function GET(req: Request, ctx: { params: Promise<{ slug?: string[] }> }): Promise<Response> {
    const slug = slugOf((await ctx.params).slug);
    const site = await getSiteData(brand);
    const found = slug === null ? undefined : site.pages.find((p) => p.slug === slug);
    const page = found && isRoutePublic(found, site.cfg) ? found : undefined;
    const query = new URL(req.url).searchParams;
    const paused = !site.preview && (await inMaintenance());
    const html = `<!DOCTYPE html>${await render(site, page, Object.fromEntries(query), paused)}`;

    // Without the published content (or during maintenance) the answer is temporary: 503 tells caches and search engines so.
    const temporary = paused || site.dataSource === 'seed-fallback';
    const cacheable = page && !temporary && !site.preview && site.dataSource !== 'snapshot' && !process.env.SITE_PASSWORD && !(QUERY_KINDS.has(page.kind) && query.size > 0);
    const headers: Record<string, string> = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cacheable ? PAGE_CACHE : NO_CACHE, 'Speculation-Rules': '"/api/speculation/"' };
    if (cacheable) {
      // Weak: the same content may be sent with a different compression.
      headers.ETag = `W/"${createHash('sha256').update(html).digest('base64url').slice(0, 22)}"`;
      if (req.headers.get('if-none-match')?.split(/\s*,\s*/).includes(headers.ETag)) return new Response(null, { status: 304, headers });
    }
    if (temporary) headers['Retry-After'] = RETRY_AFTER;
    return new Response(html, { status: temporary ? 503 : page ? 200 : 404, headers });
  };
}
