# Coding agent instructions (Codex / Claude Code)

Read in this order before changing anything: `CODEX-HANDOFF.md`, `README.md`, `ARCHITECTURE.md`, `OPEN-ISSUES.md`,
`OWNER-INPUTS.md`, `RELEASE-CHECKLIST.md`, then `reference/CODEX-MASTER-PROMPT.md` (original requirements).

Rules:
- `reference/` is the read-only original v0.21 package and design study. Never edit it.
- Content and routes live in `packages/core/src/content/*.ts` (single route manifest → nav, SEO, sitemap, search,
  redirects). Do not hard-code pages outside it. The owner can add pages in the admin (`custom.<brand>.<slug>` overrides);
  they go through the same `resolveSite` pipeline.
- New visible texts belong to the content files, `labels.ts`, `menu.ts` or `compare.ts` so the admin can edit them.
- Never invent prices, capacities, hours, reviews, vessels or photos. Facts carry a verification status; only the
  owner can mark them `approved`. No AI/stock/competitor imagery.
- Booking stays in FareHarbor: only registered URLs in `packages/core/src/catalog.ts`; never emit `purchase`.
- Keep the release gate fail-closed (`pnpm release:gate` exits 2 while blocked). Do not set `INDEXING_APPROVED`.
- No secrets in git. Use `.env` (git-ignored) from `.env.example`.
- Before finishing any change run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`
  (DB tests need MySQL/MariaDB via `TEST_DATABASE_URL`, name containing "test"; e2e needs `E2E_DATABASE_URL` pointing at a disposable DB). Report real results only.
- Visual reference for every page and state: `docs/design-gallery/index.html`.
