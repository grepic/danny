# Changelog

## 1.5.0-rc.1 — reliability, privacy and image sharpness (2026-12-28)
**Upgrade:** `pnpm install`, `pnpm build`, restart; no database change. Then run `./install.sh` again or add the nightly job (docs/OPERATIONS.md).
- **Structured data follows the admin:** phone, legal name and approved opening hours; the disputed address is left out until approved.
- **Database outage:** the sites keep the last published texts, prices and photos instead of falling back to the original ones; without such a copy they answer 503.
- **Maintenance page** (`deploy/maintenance.sh`), **health check** (`/healthz/`), `deploy/check.sh`.
- **Backups** rewritten for Docker and native: photos included, verified, optional encryption and copy elsewhere; new `deploy/restore.sh`; nightly job from the installer.
- **Enquiries:** automatic deletion after `INQUIRY_RETENTION_DAYS` (off until the owner sets it); the form is shown only when its recipient is set; the dashboard warns about undelivered notifications.
- **Private preview:** `SITE_PASSWORD`; set by the installer when no domains are given.
- **Photos:** two more sizes (720, 1280) and exact size hints. Photos uploaded earlier keep three sizes until uploaded again. Photo addresses no longer redirect.
- **SEO:** old addresses reach the page in one redirect; www redirects to the main domain (installer); robots.txt no longer hides `noindex` from search engines; an empty gallery is not indexed; `lastmod` follows every published change.
- HSTS starts at one day (`HSTS_MAX_AGE`, `HSTS_SUBDOMAINS`). The header fits when text is enlarged to 200 %.
- CI workflow, SBOM (`pnpm sbom`), `GREPIC-STANDARD.md`.

## 1.4.0-rc.1 — public sites without a browser framework, cacheable pages (2026-12-25)
- **JavaScript** on every public page: about 5 kB compressed instead of about 187 kB (React, Next.js runtime and the validation library are no longer sent). HTML of the Aloha home page: 5.7 kB compressed instead of 12.9 kB. Texts, headings and SEO tags are unchanged.
- **Caching:** pages can be cached (before: `no-store`), 304 when unchanged, one year for hashed CSS/JS/fonts, 30 days for photos. The nginx set-up of `install.sh` and the example keep pages for a minute and serve them even while the app is down.
- Fonts are preloaded; Chromium prefetches a page when the visitor points at its link.
- The planner is calculated only on the server; the script fetches the answer. Contact form errors, filters, comparison, gallery, checklist, calculator, sharing, consent and events work as before.
- **Security:** public pages allow only their own script files (no nonce, no inline scripts).
- New dev dependency: esbuild. Upgrade: `pnpm install`, `pnpm build`, restart; no database change.

## 1.3.0-rc.1 — new pages, section order, menu, labels, forgotten password (2026-12-25)
**Upgrade: run `pnpm db:migrate`** (new table `password_resets`).
- **New pages** can be created, published and deleted in Pages. They get their own address, breadcrumb, SEO, sitemap and search entry. Deleting one (or hiding a boat) also removes links to it from menus and texts.
- **Sections** of every page can be added, removed and reordered; the home page's fixed parts can be reordered and hidden. Links below sections and the button under the introduction are editable.
- **Menu & labels** (new): header menu, footer columns, about 130 button and form texts per site, comparison table (rows, order, column names; capacity, departure and operator still come from the verified facts).
- **Forgotten password** by e-mail: one-time link, 30 minutes, stored only as a hash, same answer for unknown addresses, rate limited, signs out all devices, two-step verification stays on. Without SMTP: `pnpm admin:reset-password`.
- New setting `ADMIN_PUBLIC_URL`. The admin stays English only.
- Still fixed in code: legal and safety notices (FareHarbor disclosure, planner notices, cookie consent), form error messages, the look of each section, the order inside booking, rates, planner and contact blocks.
- Default HTML of all 50 pages is unchanged; texts saved by 1.2.0 are still read.

## 1.2.0-rc.1 — page text editor in the admin (2026-12-25)
- **New admin page “Pages”**: headings, introductions, cards, steps, FAQ, checklists, paragraphs, home page slogans and the SEO title/description of every page (23 Aloha, 25 Rent Boats). List items can be added, removed and reordered. One draft → preview → owner publish per page; “Restore original texts”.
- Home, contact, gallery and planner-banner copy moved from components into `packages/core/src/content` (`blocks`). Rendered HTML of all 50 pages compared before/after: identical.
- Site search, FAQ structured data and sitemap `lastmod` now follow the edited texts; pages of hidden services no longer appear in the sitemap.
- Texts are plain text (HTML is escaped); item links may only point to pages of the same site or links already on that page.
- Services: the short text on boat cards is editable (Content → Services).
- Not editable: page list, order and type of sections, menus, button and form labels, comparison table rows, link labels.

## 1.1.0-rc.1 — MySQL / MariaDB instead of PostgreSQL (2026-12-24)
- **Database is now MySQL 8 / MariaDB 10.6+** (hosting databases, phpMyAdmin). `pg` replaced by `mysql2`; schema, queries, migrations, installer (`--create-db`, `--db-url mysql://…`), docker-compose (MariaDB 11.4) and backup script converted. `POSTGRES_PASSWORD` is now `DB_PASSWORD`.
- Every connection forces UTC and strict SQL mode, so host defaults cannot shift dates or silently cut text. JSON is stored as validated LONGTEXT.
- **Existing PostgreSQL database:** run `pnpm db:backup` with the old version, then `pnpm db:restore <file>` with this one (content, media metadata, sign-offs). Users and inquiries are not in that file; create users again.
- Fixed: `pnpm demo:seed` did not create the demo login although the docs said so. It now does, only when no account exists; `demo:clear` removes it and the release gate stays blocked while it exists.

## 1.0.0-rc.5 — demo data (2026-12-07)
- **`pnpm demo:seed` / `pnpm demo:clear`**: fills the dev database with clearly labelled placeholder content (synthetic "DEMO PHOTO" images, fake facts, indicative price tables, announcement, demo owner) so every screen can be seen filled in. All values carry the marker `DEMO DATA`.
- Release gate treats demo-sourced facts/images as NOT approved and adds check `demo.removed` (36 checks); demo data can never unblock a release. Run `pnpm demo:clear` before launch.
- `install.sh` now sets an absolute `MEDIA_STORAGE_DIR` (shared by admin + public apps). Planner rate box contrast fixed (axe test added).
- Screenshots: `docs/demo-preview/`.

## 1.0.0-rc.4 — installer and code audit (2026-12-07)
- **New `install.sh`** (`check` / `docker` / `native`): secrets, `.env`, build, migrations, first owner, systemd or containers, optional nginx + certbot, `--no-db` mode, `--db-url` for managed PostgreSQL. Tested: native + local PostgreSQL, owner login, no-database mode. Not tested: docker mode, systemd, nginx, certbot.
- `docker-compose.yml`: `BIND_ADDR` (public sites bind 127.0.0.1 behind a proxy, or 0.0.0.0 for private IP staging; admin always 127.0.0.1).
- Code audit: see `docs/AUDIT-CZ.md`.

## 1.0.0-rc.3 — indicative price table (2026-12-06)
- **New:** owner-editable indicative price table per service: seasons (date ranges, may wrap the new year), weekday / weekend / holiday rates, exact holiday dates, optional "Friday counts as weekend", durations/options, note, **"listed through" expiry** (table hides itself afterwards) and approval status + source. Shown only when `approved` + source + published + not expired.
- Admin: new **Pricing** page (draft → preview → owner publish, history/audit through the existing content workflow). Forms keep typed values after a validation error (`ActionForm keepValues`).
- Public: seasonal/weekend/holiday table on Rates, "Indicative rates from $X" in the booking panel, and an **indicative rate for the chosen date** in the planner (holiday > weekend > weekday). No JSON-LD offers, no prices unless the owner supplies and approves them. FareHarbor remains the only source of the final price.
- Tests: +15 unit tests (`pricing.test.ts`), +1 E2E flow (validation of overlapping seasons, draft not public, publish, rates/panel/planner, axe on the table). Viewer role has no save control on Pricing.
- Docs: `docs/KONKURENCE-CZ.md` (competitor analysis — **partial**, see its scope note).

## 1.0.0-rc.2 — deployment hardening (2026-12-06)
- **Fix:** HSTS and `X-Robots-Tag` were baked in at build time (a Docker build without env shipped no HSTS, and approving launch needed a rebuild). They are now set per request in the proxy from the runtime environment; admin is always noindex. GA4 id read at runtime in the proxy.
- Added `packages/ui/test/proxy.test.ts` (4 tests; total 42), `deploy/env.production.example`, `deploy/backup.sh`, `docs/NASAZENI-CZ.md` (Czech step-by-step hosting guide).
- Re-verified: lint 0, typecheck 6/6, 42 unit/DB tests, 3 builds, E2E 181 passed / 1 skipped, gate BLOCKED 0/35.

## 1.0.0-rc.1 — delivery verification (2026-12-06)
- Imported the rc.1 source into this repository; clean install, lint, typecheck, 38 unit/DB tests, 3 production builds and 181 E2E tests re-run and passing.
- Added `docs/design-gallery/` (122 merged page/state screenshots, both brands, desktop + mobile, admin) and `scripts/compress-screenshots.mjs`.
- `pnpm audit --prod`: no known vulnerabilities. Release gate unchanged: BLOCKED 0/35 pending owner inputs.

## 1.0.0-rc.1 — 2026-12-06 (tested local implementation; not released)
### Added
- pnpm monorepo with Next.js 16.5 apps for Aloha (Luxury Coastal) and Rent Boats (Modern Marine, Pacific Signature
  provisional), shared `core`, `db`, `ui` packages; originals preserved in `reference/`.
- All v0.21 routes migrated to clean URLs with 308 redirects from `.html`; real 404; private design-system route.
- Route-manifest-driven metadata, absolute canonicals, OG/Twitter cards (existing 52 OG images), favicons/manifest,
  JSON-LD graph (LocalBusiness/Organization, WebSite, WebPage, BreadcrumbList, Service, FAQPage), fail-closed
  robots/sitemap/X-Robots-Tag.
- Trip planner with Destin-time date rules and published-capacity gating (refuses unknown/over-limit handoffs).
- FareHarbor handoff adapter with URL allow-list and kill switch; booking CTAs incl. accessible mobile sticky bar.
- Server enquiry endpoint (origin check, honeypot, timing, keyed rate limit, zod, DB storage, SMTP/sink adapter),
  JS and no-JS flows.
- Filterable experiences, compare toggles, server-side search, lightbox galleries, checklist, cost split, on-request
  maps, share/save.
- Consent-aware GA4 adapter (off by default, Consent Mode v2), PII-free event allow-list, offline test capture.
- Private admin: MFA (TOTP), RBAC, audit log, draft/preview/publish content workflow, media library with provenance,
  rights approval, slot eligibility, responsive variants, inquiries workflow, release-gate sign-offs, users,
  JSON backup/restore, palette comparison.
- Security headers + nonce CSP; Dockerfile, docker-compose, nginx example; release-gate and inventory scripts.
- Tests: 38 Vitest, 181 Playwright (4 viewports, axe WCAG 2.2 AA on all 50 routes), Lighthouse lab runs.
### Changed vs v0.21
- "Plan & booking preview" became a working planner; the "local draft" contact form became a real server endpoint.
- Third-party photo-source list moved from the public gallery into the admin.
- Legal drafts rewritten to describe this implementation's actual behaviour (still pending legal approval).
### Not done / blocked
- See `OPEN-ISSUES.md` and `RELEASE-GATE.json`.
