# Destin — Aloha Pontoon Rentals & Rent Boats Destin FL

Two independently deployable Next.js 16 (App Router, TypeScript) websites plus a private owner admin, built from the
Destin v0.21 static design package and the Modern Marine study.

| App | Path | Local port | Identity |
|---|---|---|---|
| Aloha Pontoon Rentals | `apps/aloha` | 3001 | Luxury Coastal — emerald / ivory / champagne, Fraunces + Manrope |
| Rent Boats Destin FL | `apps/rent-boats` | 3002 | Modern Marine — Pacific Signature palette (provisional), Inter Tight + Manrope |
| Owner admin (private) | `apps/admin` | 3010 | Content, media, inquiries, release gate, users, audit, backup |

Shared packages: `packages/core` (domain model, seed content, validation, SEO/JSON-LD, booking adapter, planner,
analytics contract, release gate), `packages/db` (MySQL/MariaDB, auth, RBAC, workflow, media pipeline), `packages/ui`
(shared React components, route factories, CSP proxy, base CSS). The supplied originals are preserved read-only in
`reference/`.

> **Status: tested local implementation — NOT release-ready.** The release gate is BLOCKED (35 owner-side items:
> verified photos, business facts, legal texts, FareHarbor verification, SMTP, GA4, DNS/TLS, sign-offs). Production
> indexing and sitemaps stay off until it passes. See `RELEASE-CHECKLIST.md` and `OWNER-INPUTS.md`.

## Requirements
- Node.js ≥ 22.9 (tested on 22.23), pnpm 10 (`corepack enable`)
- MySQL 8 or MariaDB 10.6+ (local install, hosting database, or `docker compose up db`)
- Google Chrome / Chromium for end-to-end tests (`PW_CHROME_PATH`, default `/usr/bin/google-chrome`)

## One-command install (server)
`./install.sh check` then `./install.sh docker …` or `./install.sh native …` — see `docs/INSTALACE-CZ.md` (Czech) for options, hosting requirements and what was tested.

## Local setup (clean checkout)
```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env                 # then edit: DATABASE_URL, generate secrets with `openssl rand -base64 48`
for a in aloha rent-boats admin; do ln -sf ../../.env apps/$a/.env; done   # each Next app reads the root .env
set -a; . ./.env; set +a
pnpm db:migrate                      # creates the schema (idempotent)
pnpm admin:create-owner -- --email you@example.com --name "Owner"   # prompts for a password; no default accounts
pnpm build && pnpm start             # production servers on 3001 / 3002 / 3010
# or: pnpm dev                        # development servers with hot reload
```
Without `DATABASE_URL` the public sites still run from validated seed content; the enquiry form is then switched
off (call/email fallback shown) and the admin shows a setup notice.

Local test mail: `MAIL_MODE=sink` stores notifications in the `mail_outbox` table (visible in Admin → Inquiries).
Nothing is ever sent without `SMTP_URL`.

## Quality commands
```bash
pnpm lint                 # ESLint (flat config, typescript-eslint, react-hooks)
pnpm typecheck            # tsc in every package/app
TEST_DATABASE_URL=mysql://…/destin_test pnpm test      # Vitest unit + DB integration
pnpm build                # production builds of all three apps
E2E_DATABASE_URL=mysql://…/destin_test pnpm test:e2e   # Playwright (resets that DB!) — 181 tests, 4 viewports
pnpm release:gate         # writes RELEASE-GATE.json, exit code 2 while blocked
node --experimental-strip-types scripts/route-inventory.ts   # regenerates ROUTE-INVENTORY.csv
```

## Documentation
`ARCHITECTURE.md` · `IMPLEMENTATION_PLAN.md` · `CHANGELOG.md` · `ROUTE-INVENTORY.csv` · `SEO-AUDIT.md` ·
`QA-REPORT.md` · `OWNER-INPUTS.md` · `OPEN-ISSUES.md` · `RELEASE-CHECKLIST.md` · `RELEASE-GATE.json` ·
`docs/OPERATIONS.md` (deployment, redirects, backup/restore, maintenance, monitoring, rollback, incidents) · `docs/ANALYTICS.md` (GA4/GSC/
FareHarbor/consent checklist) · `docs/LOCAL-SEO.md` (NAP audit, GBP/Bing/Apple checklist, review templates) ·
`docs/INTEGRATIONS.md` (credentials checklist) · `docs/ZPRAVA-CZ.md` (souhrn v češtině) · `docs/screenshots/`.
