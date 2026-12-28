# Architecture

## Overview
```
reference/            read-only copy of the supplied v0.21 package, design study and handoff docs
packages/core         framework-free TypeScript: types, seed content, catalog, config, routes, redirects,
                      booking adapter, planner rules, analytics contract, SEO + JSON-LD, search, zod schemas,
                      admin override definitions, media slots, release gate
packages/db           MySQL/MariaDB access (mysql2), SQL migrations, scrypt passwords, TOTP, AES-GCM secrets at rest,
                      sessions, RBAC matrix, audit log, draft/publish workflow, inquiries, rate limiting,
                      mail adapter (SMTP / local sink), media storage pipeline (sharp), backup/restore
packages/ui           server-rendered React components, browser script, page factory (createSite), route-handler factories,
                      CSP proxy, base CSS
apps/aloha            thin Next.js app: brand id, fonts, brand CSS, route files that call the factories
apps/rent-boats       same, Modern Marine CSS
apps/admin            private Next.js admin (server actions, RBAC on every action)
e2e/                  Playwright specs; scripts/ release gate + inventory generators; deploy/ examples
```

## Rendering & routing
- One optional catch-all route per public app (`app/[[...slug]]/route.ts`) renders pages from the **route manifest**
  in `packages/core/src/content/*.ts`. The same manifest drives navigation, metadata, canonicals, robots,
  JSON-LD, the search index, the sitemap and the redirect map — a single source of truth.
- The route handler (`packages/ui/src/app-factory.tsx`) returns finished HTML from `renderToStaticMarkup`. No React, Next.js
  runtime or inline script reaches a visitor of the public sites. Components are server-only, so hooks (also `useId`) do
  not work in them. `next dev` therefore has no hot reload on the public sites: reload the page.
- One stylesheet, one deferred script (`src/browser/`, about 5 kB compressed) and the fonts are built by
  `packages/ui/scripts/build-assets.mjs` (esbuild; part of each app's `build` and `dev`) with a content hash in the name.
  After changing CSS or `src/browser` run the build (or restart `dev`).
- The script only enhances: menus, filters, compare, lightbox, planner updates (it fetches `/plan/?…` and copies the
  `[data-swap]` parts, so the rules exist only on the server), contact form fetch, checklist, consent, click events.
  Navigation (`<details>`), planner (GET), contact form (POST + 303), search and FAQ work without JavaScript.
- Caching: pages `max-age=0, s-maxage=60, stale-while-revalidate=300` + ETag (304 when unchanged); drafts, 404, database
  outage and answers to a query (plan, contact, search) `private, no-store`; build assets one year; photos 30 days.
  nginx keeps pages for a minute, so a published change is visible within about a minute. Chromium prefetches a page when
  the visitor points at its link (`Speculation-Rules`, `/api/speculation/`).
- `trailingSlash: true`; `.html` files from v0.21 308-redirect to clean routes. Unknown paths return a real 404.

## Content model
Every business fact is a `Fact<T>` with `status: approved | published-unverified | conflict | unknown` and a source.
Unknown values are never displayed as facts (e.g. fishing capacity → "Confirm with operator"). Admin overrides are
validated with zod on save **and** on read; invalid values are ignored. Draft values are visible only in Next.js
draft mode, enabled by a short-lived HMAC-signed link from the admin.

## Booking
`packages/core/src/booking.ts` — FareHarbor remains authoritative. Only three registered, operator-published
FareHarbor URLs can ever be linked (override URLs must match the registry exactly; no user parameters are appended).
`BOOKING_LINKS=disabled` replaces all handoffs with contact options. No checkout, inventory or payment logic exists
in this codebase, and no purchase event is ever emitted.

## Data & security
- Page copy: `packages/core/src/page-text.ts` derives an editable text model from the content files; one override per page
  (`page.<brand>.<slug>.text`) is validated against the page's layout and merged in `resolveSite`. If the layout changes in
  code, an old override is ignored (seed text shows) and the admin asks the editor to check and save again.
- Other admin documents, one override each: `custom.<brand>.<slug>` (page created in the admin, `custom-page.ts`),
  `menu.<brand>` (`menu.ts`), `labels.<brand>` (changed labels only, `labels.ts`), `compare.<brand>` (`compare.ts`).
  `resolveSite` merges them and drops links to pages that are not public.
- Password reset: `password_resets` keeps a SHA-256 of the token; links use `ADMIN_PUBLIC_URL`, never the request host.
- MySQL/MariaDB schema in `packages/db/migrations/` (users, sessions, content_overrides + history, media_assets,
  media_slot_assignments, inquiries, mail_outbox, audit_log, rate_limits, signoffs).
- Admin auth: scrypt (N=2^15) password hashes, lockout after 5 failures, per-IP login rate limit, session tokens
  stored as SHA-256 hashes, `HttpOnly; SameSite=Strict` (+`Secure`, `__Host-` prefix in production), 8 h expiry,
  mandatory TOTP MFA (secret encrypted with AES-256-GCM), session rotation after MFA, RBAC (owner/editor/viewer)
  checked on the server for every page and action, redacted audit log. No public registration; owners are created
  with a CLI that never uses default passwords.
- Public enquiry endpoint: same-origin check, content-type and size limits, honeypot + minimum fill time, keyed-hash
  rate limiting (raw IPs never stored), zod validation, PII excluded from logs/analytics/URLs; success is reported
  only after the database insert. Notification emails contain no personal data — staff read enquiries in the admin.
- Media: magic-byte sniffing, size/dimension limits, decode validation, originals stored privately (0600), only
  rights-approved assets are served, variants are EXIF-stripped AVIF/WebP/JPEG at 480/720/960/1280/1600 px, slot
  assignment enforces brand and eligible owner (no cross-brand or competitor imagery).
- Headers: CSP `script-src 'self'` on the public sites (plus Google hosts when GA4 is set), nonce with `strict-dynamic` in the admin; no inline scripts, `frame-ancestors 'none'`, nosniff,
  Referrer-Policy, Permissions-Policy, COOP, HSTS (production, one day until raised by env), `X-Robots-Tag: noindex` until indexing is approved.

## Analytics & consent
`packages/core/src/analytics.ts` defines an allow-list of non-personal events and a PII scrubber. GA4 loads only if
`NEXT_PUBLIC_GA4_ID` is set **and** the visitor opts in (Consent Mode v2 defaults to denied). Without GA4 no banner is
shown and the preferences dialog states that no analytics run. In non-production builds events are kept in
`window.__destinEvents` (memory only) so tests can verify instrumentation offline.

## Why these choices
- Next.js 16 App Router + React 19 (current stable per `next@16.5.0` bundled docs), TypeScript 5.9 (typescript-eslint
  does not yet support TS 7), pnpm workspaces — simplest maintainable split between two brands with shared code.
- Fonts are SIL OFL families self-hosted via `@fontsource-variable/*` (no third-party font requests).
- No CMS vendor: a small admin over MySQL/MariaDB covers the required editable fields with workflow and audit.
