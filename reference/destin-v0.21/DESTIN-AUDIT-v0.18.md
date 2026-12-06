# Destin boat websites — release audit of v0.18
Date: 2026-12-04 | Status: NOT RELEASE READY | Marina Cafe redesign deferred

## Evidence and scope
Inspected actual Aloha and Rent Boats static HTML source, CSS/JS, brand/social asset files and candidate route manifests from destin-authentic-v0.18.zip. Compared extracted files to ZIP: only QA-v0.18.json differs; audited website source files match. Read prior QA, not a new browser/hosted test. No production changes, no authenticated analytics/GBP/booking data. Public Rent Boats home checked; legacy Aloha and full legacy inventory not verified.

## Verified inventory
| Check | Aloha | Rent Boats |
|---|---:|---:|
| HTML pages |25|27|
| Unique titles/descriptions within domain |25|27|
| One H1, en-US, viewport, noindex/nofollow |25|27|
| Canonical elements |0|0|
| Candidate sitemap entries |13|15|
| OG images with 1200x630 local files, OG URL/alt/dimensions, Twitter image/card/alt |25|27|
| Photo positions (SVG placeholders; intrinsic dimensions, ALT) |31|50|
| Main images with srcset |0|0|
| Original approved photo bytes |0|0|
| Gallery placeholders |6|14|
| HTTP links to Aloha |0|27|
| Forms (all types) |6|6|
| Duplicate IDs, missing local references, missing local anchors, unlabeled inputs detected |0|0|
| Root favicon.ico, SVG, PNG 16/32/48, Apple 180, PNG 192/512 |present|present|

Assets: both brands have horizontal/stacked/mark color, white and black SVG/PNG; 6 social graphics each (profile, Facebook cover, X header, Instagram square, story, GBP cover). No linked web app manifest (optional, not an SEO defect). No GA4/GTM/purchase event or network submission in site.js. Aloha homepage includes LocalBusiness; Rent Boats homepage Organization; only generic WebPage elsewhere except 404 and components. No BreadcrumbList or detailed service entity graph. No server config in either site folder. Approx. 49 KB CSS and 64 KB Aloha JS uncompressed (before actual images); do not infer performance from these sizes.

## Prioritized backlog and acceptance tests
| ID | Priority | Finding / evidence | Acceptance |
|---|---|---|---|
| A01 | P0 | Both sites noindex; no authentication config, robots permits crawl | authenticated staging with 401/login, noindex retained; production removes noindex only from approved indexable pages |
| A02 | P0 | HTML paths *.html vs OG/candidate clean /slug/; zero canonicals; 28 draft sitemap entries; no redirect config | approved old-to-new map including /boatrentals/ and all indexed legacy URLs; exact one-hop 301, 200 canonical targets, valid 404/410, consistent links, canonical, sitemap, HTTPS; no redirect loops |
| A03 | P0 | No photo originals; 81 placeholder slots; 20 gallery placeholders | authorized real business images, provenance and subject/date check, approved operator-specific crops, WebP/AVIF where useful, srcset/sizes, real ALT/credits; no AI or unrelated businesses; regenerate previews |
| A04 | P0 | Similar content across domains; word-sequence similarity after brand-name normalization: home 74%, pontoon 85%, rates 82%, safety 88%, crab 84%, boat-and-dine 92%, contact 89%; template/legal shared content not inherently a penalty | Aloha primary pontoon specialist; Rent Boats genuine comparison hub; distinct local facts and user intent; consolidate near duplicate landing pages as appropriate; no doorway sites |
| A05 | P0 | Both contact.html forms have named personal fields, no action/method, JS intercepts submit; default GET fallback may expose name/email/message in query/logs when JS fails | safe POST endpoint with validation, spam controls and delivery test or disabled submission and explicit contact fallback; verify JS-disabled case; no PII in URL, analytics or logs beyond approved retention |
| A06 | P0 | plan.html permits 1–100 guests with no product-specific capacity enforcement; date/quote only preferences; external booking links | confirm product/boat/driver/fees/age capacities per operator; accurate validation, correct FareHarbor product, correct merchant, live inventory only if supported; approved test booking/payment/refund; no fake confirmation |
| A07 | P0 | privacy, website-terms, cookies, accessibility, operator-disclosure draft; policies unapproved | business/legal identity, applicable obligations, pricing/cancellation/weather/deposit, tracking and customer support approved; no draft copy public |
| A08 | P1 | 27 HTTP links to Aloha; legacy source not accessible in prior checks | verify HTTPS works before changing links, fix all links, check status/redirect chain and partner links |
| A09 | P1 | 52 OG files real graphic assets, but no real photos; absolute URLs not verified on host | approve brand graphics, replace selected OG artwork with authorized authentic photos, 200 HTTPS image URLs correct MIME, no auth/crawler block; inspect Facebook, X, LinkedIn, WhatsApp and iMessage previews, clear cache where possible |
| A10 | P1 | brand concept not approved; SVG/PNG/ICO present; favicon discovery not tested | approve logo with owner, verify visible nav logo matches assets; favicon stable crawlable square (prefer 48+ px), test tab/mobile/share; optional manifest only if installability needed |
| A11 | P1 | Schema mostly generic; Aloha LocalBusiness basic, Rent Boats Organization | verify legal entity, NAP, operating hours, geo, actual profiles sameAs, logo/image, IDs, truthful services, BreadcrumbList where visible; no invented Offer/aggregate rating; validate Schema.org + Google eligible types |
| A12 | P1 | no verified full legacy copy or confirmed service list; current Rent Boats site title mentions jet ski and parasailing, visible activity list only three | full legacy crawl/export, owner confirms services and partners; no unverified additions; actual fleet/terms/check-in/equipment/weather/age and rates, first-hand content, separate site copy, internal review text removed |
| A13 | P1 | No admin GBP verification | accurate names, category, hours, address, pin, phone, website, booking link, profile images, review workflow; distinct profiles only if eligible; do not create duplicate listings |
| A14 | P1 | GA4/GTM absent; no completed-booking attribution | configure tracking/consent, domain and operator integrations, test book click vs purchase transaction, currency/value/ID dedup, Ads conversion import, call and enquiry events; no PII |
| A15 | P1 | production speed unmeasured; placeholders hide real image cost | real photos, CDN/compression/cache, LCP hero priority, lower images lazy, responsive sizes, test mobile PSI/Lighthouse and actual field CWV p75 (LCP <=2.5s, INP <=200ms, CLS <=0.1) |
| A16 | P1 | static QA not hosted and no new real-device test; accessibility not certified | WCAG 2.2 AA audit contrast/focus/keyboard/zoom/screen reader/forms/gallery/reduced motion; Safari iOS, Chrome Android, Firefox, desktop and landscape; no critical failure |
| A17 | P1 | no server config or production security verification | HTTPS, HSTS after confirmation, CSP tailored to maps/booking/analytics, referrer policy, backups/rollback, no secrets, contact anti-abuse, staging access restrictions |
| A18 | P2 | internal pages visible in prototype (components, search, plan, gallery sources) | exclude component/review/debug paths from deployment, noindex utility pages as appropriate, replace source-list gallery with real public gallery, regenerate standalone previews from same source |
| A19 | P2 | no measured search rankings, ads, backlink or keyword volume data | baseline Search Console/GBP/GA4 and competitor query analysis; mapping keywords to URLs by intent; prioritize paid search only after conversion tests; monitor revenue, CPA, ROAS; no guaranteed ranking |
| A20 | P2 | AI discoverability not measured | crawlable authoritative verified content, clear entities, factual answers, consistent citations/listings and original photos. llms.txt optional for other systems, not needed by Google Search; avoid fabricated reviews, special AI schema or keyword spam |

## Public source comparison
Current Rent Boats homepage https://rentboatsdestinfl.com/ lists Aloha (since 2008, 12 passengers, optional driver), Double Fun (up to 14 passengers, Destin Harbor/Okaloosa Island, optional driver), Black Diamond, safety resources, address and contacts. These are published claims, not independently confirmed fleet facts. Legacy /boatrentals/ exists in search index; full retrieval failed in this audit. Preserve URL equity; reconcile all facts with business owner. Website title also mentions jet ski and parasailing; actual availability not confirmed. No new services added on that basis.

## Reference standards
- Google migration https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes
- Canonical https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Google spam/doorways https://developers.google.com/search/docs/essentials/spam-policies
- Business schema https://developers.google.com/search/docs/appearance/structured-data/local-business
- GBP eligibility https://support.google.com/business/answer/3038177 and https://support.google.com/business/answer/12756178
- Google AI optimization https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- Favicon https://developers.google.com/search/docs/appearance/favicon-in-search
- Image SEO https://developers.google.com/search/docs/appearance/google-images
- CWV https://web.dev/articles/vitals
- WCAG https://www.w3.org/TR/WCAG22/
- FareHarbor GA4 https://help.fareharbor.com/hc/en-us/articles/42957815081883-Setting-up-Google-Analytics-4-GA4-to-work-with-FareHarbor
- FareHarbor Ads https://help.fareharbor.com/hc/en-us/articles/42957830296475-Tracking-conversions-in-Google-Ads-using-GA4

Next recommended release: v0.19 content differentiation and technical safety fixes (A04/A05/A06 as far as verified data permits, A08 after HTTPS confirmed, A11 draft, A12, A18). Parallel owner dependency: original photos, actual booking/pricing/legal facts and read access to current site, GBP, Search Console, FareHarbor. Stage v0.20 after fixes and content review; production only after release gates. No new website version or fixes performed in this audit.
