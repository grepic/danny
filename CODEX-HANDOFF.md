# Handoff for the next coding agent (Codex)

## What this package contains
| Folder / file | Content |
|---|---|
| `apps/aloha`, `apps/rent-boats`, `apps/admin` | Three Next.js 16 apps (two public sites + private owner admin) |
| `packages/core`, `packages/db`, `packages/ui` | Shared domain/content/SEO/booking logic, MySQL/MariaDB layer, shared UI + CSS |
| `e2e/`, `packages/*/test/` | Playwright (181 tests, 4 viewports, axe) and Vitest (38 tests) |
| `docs/design-gallery/` | **Complete graphics**: 122 screenshots — every page of both sites on desktop and mobile, interaction states, admin. Open `index.html` |
| `docs/screenshots/`, `docs/lighthouse/`, `docs/qa/` | Test screenshots per viewport, Lighthouse reports, test logs |
| `reference/` | Untouched original v0.21 source, Modern Marine design study, original CODEX-MASTER-PROMPT.md, AGENTS.md |
| Root docs | README, ARCHITECTURE, IMPLEMENTATION_PLAN, CHANGELOG, ROUTE-INVENTORY.csv, SEO-AUDIT, QA-REPORT, OWNER-INPUTS, OPEN-ISSUES, RELEASE-CHECKLIST, RELEASE-GATE.json |

Online canvas with the same graphics (owner's account): https://claude.ai/artifact/5KZpeUntfGZ3K8MKooRxgZ

## State (2026-12-06)
Tested local implementation of all phases 1–3 and 5 of the master prompt. Phase 4 (live integrations) and launch are
blocked by owner inputs — release gate 0/35 owner items (+ `demo.removed`, passes only after `pnpm demo:clear`). Not deployed anywhere. No production site, account or booking touched.

## Quick start
See `README.md` → "Local setup". Summary: `pnpm install`, copy `.env.example` → `.env`, symlink it into each app,
`pnpm db:migrate`, `pnpm admin:create-owner -- --email …`, `pnpm build && pnpm start` (3001 / 3002 / 3010).

## Suggested next tasks (in priority order)
1. Ingest owner inputs as they arrive (`OWNER-INPUTS.md`): approved facts via admin, photos via Admin → Media,
   legal texts in `packages/core/src/content/shared.ts`.
2. After real photos exist: regenerate the 52 OG images (1200×630) from approved media + approved palette.
3. Configure SMTP, GA4 (consent tested), FareHarbor verification — follow `docs/INTEGRATIONS.md`, `docs/ANALYTICS.md`.
4. Extend `packages/core/src/redirects.ts` from a Search Console legacy-URL export.
5. Build Docker images on the target host (not executed here) and set up private HTTPS staging; rerun all tests there.
6. Add individual vessel pages only when the owner provides a verified fleet list.
Keep every gate fail-closed; never mark facts `approved` without written owner confirmation.
