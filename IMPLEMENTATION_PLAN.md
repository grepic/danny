# Implementation plan & status (2026-12-06)

| Phase (CODEX-MASTER-PROMPT §10) | Status | Evidence |
|---|---|---|
| 1. Inspect inputs; plan, route inventory, open issues | Done | All 52 v0.21 pages extracted; `ROUTE-INVENTORY.csv` (53 rows), `OPEN-ISSUES.md` |
| 2. Scaffold apps & shared packages; migrate routes/content/assets; brand identities; private palette screen | Done | `apps/*`, `packages/*`; 50 routes + 404 per brand pair; logos/OG/social assets reused unchanged; Admin → Design review |
| 3. Search, galleries, planner, contact endpoint, content admin, SEO/schema, media intake, release gate | Done | e2e `features.spec.ts`, `admin.spec.ts`; `RELEASE-GATE.json` |
| 4. Authorized integrations | Blocked by owner | FareHarbor (published links only, unverified), SMTP, GA4/GSC, GBP — disabled/fail-closed, see `docs/INTEGRATIONS.md` |
| 5. Lint, typecheck, unit/integration, build, browser tests, a11y, screenshots, lab performance | Done | `QA-REPORT.md` |
| 6. Private review, source export, docs; production gate false | Done (local) | ZIP export; no hosted staging was available from this environment |

## Route mapping decisions
- All 24 Aloha and 26 Rent Boats content routes retained one-to-one with clean URLs; `404.html` → real 404 handler.
- `components.html` → private `/components/` (dev/staging only; 404 in production).
- Gallery: the public page now shows only rights-approved media (honest empty state today). The v0.21 third-party
  "photo source shortlist" moved to Admin → Media → "Photos to request" because it is internal sourcing data.
- Aloha `/compare/` compares durations of the same pontoon (not other vendors), Rent Boats compares the three
  operators — preserving the cannibalisation strategy in `LOCAL-SEO-v0.21.md`.
- Individual vessel pages: not created — no verified fleet inventory exists (never invent vessels). The content
  model supports adding them once the owner supplies boats, capacities and photos.

## Next steps (owner-dependent)
1. Owner inputs 01–16 (`OWNER-INPUTS.md`). 2. Upload/approve original photos; assign slots. 3. Approve facts in the
admin (status → approved). 4. Configure SMTP + recipients, GA4 + consent test, FareHarbor verification with an
authorized test booking procedure. 5. Private staging with HTTPS + access control; final QA; sign-offs; set
`INDEXING_APPROVED=true` only after `pnpm release:gate` exits 0.
