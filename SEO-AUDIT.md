# Technical SEO, local SEO and AI-discovery audit (implementation state)

Sources checked: Google Search Central (canonicalization, robots meta/X-Robots-Tag, sitemaps, redirects,
LocalBusiness/Organization/Breadcrumb structured data, FAQ guidance), Schema.org vocabulary, and the v0.21 audit docs.

## Implemented
| Area | Implementation | Verified by |
|---|---|---|
| Titles/descriptions | Unique per brand, ≤ 70 / 50–170 chars, editable (validated) in admin | unit test `route inventory` |
| Headings | Exactly one `<h1>` per page; semantic landmarks, breadcrumb nav | e2e routes.spec (50 routes) |
| URLs | Clean, lowercase, trailing slash; `.html` → 308; `/boatrentals` → `/fleet/` (candidate) | e2e + unit |
| Canonical | Absolute self-canonical from `SITE_URL` on every page | e2e |
| Indexing | Fail-closed: `noindex` meta + `X-Robots-Tag` + `robots.txt Disallow: /` + sitemap 404 until `DEPLOY_ENV=production` and `INDEXING_APPROVED=true`. Production sitemap = approved canonical 200 pages only (excludes plan, search, components, legal until approved) | unit + e2e |
| Open Graph / X | og:title/description/url/site_name/locale/type, image 1200×630 + alt + type, `summary_large_image` | e2e checks og:image file exists |
| Icons | favicon.ico/svg, 16/32/48 PNG, apple-touch 180, manifest 192/512 | e2e manifest |
| JSON-LD | `@graph` with stable `@id`s: Aloha `LocalBusiness`, Rent Boats `Organization` (no GBP-eligibility claim), WebSite, WebPage/ContactPage, BreadcrumbList, Service (provider = named operator, broker = Rent Boats), FAQPage on FAQ pages. **No** Offer/price/AggregateRating/Review (no verified data). `<` escaped | unit tests |
| Performance | SSR HTML, ~184 KB JS (framework), self-hosted fonts, no third-party requests by default, responsive AVIF/WebP media pipeline | Lighthouse lab |
| Internal linking | Mega-nav, footer, related-links rows, breadcrumbs, service ↔ compare ↔ rates ↔ planner | — |

## Keyword roles (anti-cannibalisation)
- **Aloha** owns pontoon-specific intent: "pontoon rental Destin", "Crab Island pontoon", "Bentley pontoon", driver
  options, family planning. Aloha `/compare/` compares *durations*, not vendors.
- **Rent Boats** owns comparison/activity intent: "Destin boat rentals", "double decker waterslide boat Destin",
  "fishing charter Destin", "pontoon vs slide boat". Its `/pontoon/` page positions Aloha within the mix and links to
  Aloha's booking, not a duplicate landing page.
- No doorway pages, no extra domains, no pages for unconfirmed jet ski/parasailing offers.

## AI search / answer engines
Clear factual answers in FAQ and "Useful local information" blocks, explicit operator attribution, source status for
each fact, operator disclosure page, indexable server-rendered HTML, no `llms.txt` dependency, no ranking promises.

## Lab results (no field data exists)
Lighthouse 12.8.2, default mobile emulation (Moto G Power, simulated slow 4G, 4× CPU), local production build over
HTTP, Postgres local:

| Page | Perf | A11y | BP | SEO* | FCP | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|---|
| Aloha / (first run) | 94 | 100 | 96 | 66 | — | 2.0 s | 0 | 260 ms |
| Aloha /pontoon/ | 95 | 100 | 96 | 66 | 1.4 s | 2.1 s | 0.033 | 210 ms |
| Aloha /contact/ | 96 | 100 | 96 | 66 | 1.4 s | 2.5 s | 0.022 | 130 ms |
| Rent Boats / | 91 | 100 | 96 | 66 | 1.6 s | 2.8 s | 0 | 220 ms |
| Rent Boats /double-decker/ | 95 | 100 | 96 | 66 | 1.4 s | 2.5 s | 0.006 | 140 ms |
| Rent Boats /plan/ | 94 | 100 | 96 | 66 | 1.4 s | 2.5 s | 0.018 | 190 ms |

\*SEO 66 is expected: pages are intentionally `noindex` before launch. Best-practices 96: Chrome "inspector issue"
for CSP `upgrade-insecure-requests` on plain-HTTP localhost. Raw reports in `docs/lighthouse/`. Lab values are not
field Core Web Vitals; LCP on throttled mobile is borderline (2.1–2.8 s) — re-measure on HTTPS staging with
real photos (AVIF variants + priority hero) and CrUX/RUM after launch.

## Remaining SEO blockers
Legacy URL inventory (GSC export), verified NAP, approved legal pages, real photography (ImageObject), production
domains/TLS, Search Console verification and sitemap submission, GBP linkage. See `docs/LOCAL-SEO.md`.
