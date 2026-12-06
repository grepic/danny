# Changelog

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
