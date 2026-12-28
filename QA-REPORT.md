# QA report — 2026-12-06 (local, production builds)

## 1.5.0-rc.1 run (reliability, privacy, image sharpness) — 2026-12-28
Lint 0, typecheck clean, build 3/3, Vitest 94/94 on MariaDB 10.11 and MySQL 8.0, `pnpm audit --prod` without known vulnerabilities. Playwright: full suite on MariaDB 186 passed / 1 skipped; admin + features (desktop) on MySQL 22 passed. Release gate: blocked as expected (exit 2).
Photo size hints: 473 places at 11 window widths on both sites, 0 outside the limits (`scripts/check-image-sizes.mjs`, demo pictures).
Run by hand on local production builds: database down with and without a saved copy (200 with the published phone / 503); maintenance on and off, also behind nginx 1.24 with its cache; password on pages, photos and API; old addresses in one redirect; www redirect with the installer's nginx configuration (HTTP only).
Backup and restore, native mode, separate test database: encrypted backup, deleted photos and a dropped table restored, photos identical; refused when a photo is missing or the passphrase is wrong; copy with rsync to a local folder; nightly job deleted one 400-day-old test enquiry and kept the new one.
Not tested: Docker mode of these scripts, the cron job on a real server, HTTPS/certbot, real hosting, the CI workflow, Safari and Firefox.

## 1.4.0-rc.1 run (public sites without a browser framework, caching) — 2026-12-25
Lint 0, typecheck clean, build 3/3, Vitest 83/83 on MariaDB 10.11 and MySQL 8.0. Playwright: full suite on MariaDB 184 passed / 1 skipped; admin + features (desktop) on MySQL 22 passed.
Lighthouse 12 (mobile, local server, placeholder or demo pictures): performance 99–100, accessibility 100, best practices 100 on both home pages, Aloha /pontoon/ and Rent Boats /plan/; LCP 1.7–1.9 s, CLS 0, 97–133 KiB in total (6 December: performance 91–96, 274–285 KiB). SEO 66–69 only because the sites are still `noindex` (release gate).
Some home page runs failed with the tool error NO_NAVSTART and were repeated.
HTML of all 50 public pages compared with 1.3.0: same texts, headings and SEO tags, except for the interactive parts that were rewritten.
nginx 1.24 with the configuration from `install.sh` (HTTP, local): cache hit under 1 ms, 304, drafts bypass the cache, planner answers not stored, pages still served with the app stopped.
Consent: with a test GA4 ID nothing is requested before "Allow", and nothing after "Keep analytics off".
Not tested: a real hosting, HTTPS/certbot, a CDN, Safari and Firefox.

## 1.3.0-rc.1 run (new pages, section order, menu, labels, forgotten password) — 2026-12-25
Lint 0, typecheck clean, build 3/3, Vitest 82/82 on MariaDB 10.11 and MySQL 8.0. Playwright: full suite on MariaDB 182 passed / 1 skipped; admin + features (desktop) on MySQL 22 passed.
New E2E coverage: create, preview, publish and delete a page; section and home page order; menu, labels, comparison table; restore originals; axe on every new screen; viewer read-only; password reset link (unknown address, single use, two-step verification kept).
Default HTML of all 50 public pages compared with 1.2.0 (no database): no differences.
Not tested: delivery through a real SMTP server (tests read the local mail sink).

## 1.2.0-rc.1 run (page text editor) — 2026-12-25
Lint 0, typecheck clean, build 3/3, Vitest 70/70 on MariaDB 10.11 and MySQL 8.0. Playwright: full suite on MariaDB 181 passed / 1 skipped; admin spec on MySQL passed 3× in a row.
The owner test now edits a page end to end (validation message, add + reorder a question, draft not public, preview, publish, HTML escaped, search, restore) with axe on the editor; viewer is read-only.
HTML of all 50 public pages (no database) compared before/after moving copy out of components: no differences.
One earlier full run failed on `document-title`: Next.js briefly re-renders `<head>` after a server action; the test now waits for the title before running axe.

## 1.1.0-rc.1 run (MySQL / MariaDB) — 2026-12-24
Both servers ran with a deliberately awkward setup (server time zone +05:00, empty `sql_mode`).
| Check | MariaDB 10.11.14 | MySQL 8.0.46 |
|---|---|---|
| Vitest incl. DB integration | 64/64 | 64/64 |
| Playwright | full suite: 181 passed / 1 skipped | admin + features, desktop: 21 passed |
| Manual import of `001_init.sql`, then `db:migrate` | ok | ok |

Lint 0, typecheck 6/6, build 3/3. On MariaDB also: `install.sh native --create-db --no-systemd` in a clean copy, `demo:seed`/`demo:clear`, `db:backup`/`db:restore`, demo login under `pnpm dev`.
Not tested: MySQL 5.7, real shared hosting, remote DB over TLS, docker mode, `deploy/backup.sh`, systemd, nginx, certbot. Sections below describe earlier PostgreSQL-based versions.

## rc.3 run (price table) — 2026-12-06
lint 0 problems; typecheck 6/6; Vitest 53/53 (core 40, ui 4, db 9 incl. new pricing tests); `pnpm build` 3/3; Playwright **181 passed / 1 skipped / 0 failed**
(the price-table flow is part of the owner admin test: overlap rejected, draft not public, publish, rates table + booking panel + planner holiday rate, axe 0 violations on the table; viewer has no save control).
Competitor analysis: partial — competitor hosts unreachable from the build environment (see `docs/KONKURENCE-CZ.md`).

## Independent re-verification (second run, clean checkout)
Re-run from a fresh `pnpm install --frozen-lockfile` in the delivery repository (Node 22.23.5, pnpm 10.28.0,
PostgreSQL 16, system Chrome): lint 0 problems; typecheck 6/6; Vitest 38/38 (42/42 after rc.2); `pnpm build` 3/3 apps;
Playwright **181 passed / 1 skipped / 0 failed** (2.2 min, `--trace off`); `pnpm release:gate` BLOCKED 0/35 owner items (+ `demo.removed`, passes only after `pnpm demo:clear`) (exit 2,
expected); `pnpm audit --prod`: **no known vulnerabilities**. Screenshots in `docs/screenshots/` regenerated by that run
(JPEG via `scripts/compress-screenshots.mjs`). Docker daemon unavailable → image build still untested.


Environment: Ubuntu 24.04 container, Node 22.23.5, pnpm 10.28.0, Next.js 16.5.0 (Turbopack), React 19.3.1,
TypeScript 5.9.3, PostgreSQL 16.15 (local), Google Chrome (system) via Playwright 1.65.2, axe-core/playwright 4.14.1,
Lighthouse 12.8.2. Logs in `docs/qa/`.

## Results
| Check | Command | Result |
|---|---|---|
| Lint | `pnpm lint` | **0 problems** |
| Typecheck | `pnpm typecheck` | **6/6 packages pass** |
| Unit + DB integration | `TEST_DATABASE_URL=… pnpm test` | **38/38 pass** (route inventory, SEO/indexing gate, JSON-LD, booking allow-list, planner rules, analytics PII scrub, consent, search, zod, overrides, image sniffing, release gate; DB: auth, lockout, RBAC, sessions, TOTP + encryption, draft/publish/history, rate limit, inquiries, audit redaction, backup/restore) |
| Production build | `pnpm build` | **3/3 apps build** |
| End-to-end | `pnpm test:e2e` | **181 passed, 0 failed, 1 skipped** (mobile-only axe test skipped by design on desktop) in 3.6 min |
| Release gate | `pnpm release:gate` | **BLOCKED (exit 2), 0/35 owner items (+ `demo.removed`, passes only after `pnpm demo:clear`)** — expected until owner inputs exist |

### E2E coverage (projects: desktop 1440×900, tablet 834×1112, mobile portrait 390×844, mobile landscape 844×390)
- All 50 public routes (both brands): HTTP 200, one H1, unique title/description, absolute canonical, OG image file
  exists, valid JSON-LD, no `img` without alt, `X-Robots-Tag: noindex`, CSP present, **zero console errors**.
- **axe-core WCAG 2.0/2.1/2.2 A+AA: 0 violations on all 50 routes** (desktop) + 4 key pages on mobile portrait and
  landscape (reduced motion emulated to avoid sampling mid-animation).
- 404 status/page, `.html` → 308 redirects, `/boatrentals` redirect, robots disallow, sitemap 404 pre-launch,
  manifest, security headers, no `x-powered-by`.
- Booking: only registered FareHarbor URLs, `rel=noopener`, `booking_handoff` event recorded, never `purchase`,
  nothing sent without consent; phone clicks tracked without the number.
- Planner: within/over published limit, fishing capacity unknown → contact, past-date validation in Destin time,
  quick planner GET handoff; **no-JS** planner and contact form.
- Contact: client validation errors, honest success after DB storage, JS and no-JS paths (curl also verified 403
  bad origin, 422 invalid, 201 success, 303 no-JS redirect, mail sink capture).
- Filters/empty state, compare toggles/empty state, server search + empty state, lightbox keyboard + focus return,
  persistent checklist, cost split, FAQ keyboard, map on request, cookie dialog (no GA → no tracking cookies/scripts),
  save experience.
- Navigation: desktop disclosure via keyboard + Escape focus return; mobile drawer open/close/Escape, focus
  return, skip link, sticky CTA visible on mobile only.
- Responsive: no horizontal overflow on any route in all 4 viewports; 320 px reflow (≈400% zoom equivalent of
  1280 px) on key pages; reduced motion disables animation.
- Admin: auth required, wrong password error, MFA enrolment and TOTP login, server-side validation rejection,
  draft not public until publish → published title live on site, media upload attestation, rights approval,
  slot assignment, approved variant served (unknown id 404), viewer RBAC read-only/denied pages.

### Screenshots
`docs/screenshots/{desktop,tablet,mobile-portrait,mobile-landscape}/` — 8 key pages per viewport (viewport + full
page on non-desktop), produced by `e2e/screens.spec.ts`, then converted to JPEG for size.

### Lab performance (Lighthouse mobile emulation, local HTTP) — see `SEO-AUDIT.md`
Performance 91–96, Accessibility 100, Best practices 96, SEO 66 (intentional noindex). LCP 2.0–2.8 s, CLS ≤ 0.033,
TBT 130–260 ms, ~275–285 KiB total transfer. Lab only; no field data exists.

## Manual checks performed
Visual review of desktop/mobile/landscape screenshots for both brands; keyboard walk-through of nav, planner and
contact; contrast adjustments (champagne eyebrow darkened to #74561F for ≥4.5:1).

## Not tested / limitations (not counted as passes)
- Real screen readers (NVDA/JAWS/VoiceOver) and real mobile devices/Safari/Firefox — Chromium only.
- Live FareHarbor checkout, real SMTP delivery, GA4 with consent, Search Console, GBP — no credentials/authorization.
- Docker image build (no daemon available; `docker compose config` validated). Hosted HTTPS staging.
- Load/penetration testing; `pnpm audit --prod` now run (clean, 2026-12-06); dev-dependency advisories not separately reviewed.
