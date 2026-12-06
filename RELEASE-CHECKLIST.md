# Release checklist (all must be true before public deployment / indexing)

Automated: `pnpm release:gate` must exit 0 (currently **exit 2 — BLOCKED, 0/35 passed** with seed data).

- [ ] Owner inputs 01–16 complete (`OWNER-INPUTS.md`), facts approved in admin (no `conflict`/`unknown` on launch-critical fields)
- [ ] ≥ 4 rights-approved original photos per brand assigned to hero/service slots; OG images regenerated from approved media + approved palette
- [ ] Legal texts approved; `LEGAL_APPROVED=true`
- [ ] FareHarbor item mapping verified with an owner-authorized test (no real charge); cross-domain attribution configured per FareHarbor docs
- [ ] SMTP configured, recipients confirmed, test enquiry received; retention period approved
- [ ] GA4 property authorized; consent banner tested (deny → no GA requests; allow → events; withdraw → cookies cleared); no PII in DebugView
- [ ] Private staging on HTTPS with access control; `DEPLOY_ENV=staging`; full e2e + axe + manual screen-reader pass on staging
- [ ] DNS/TLS, HSTS, www→apex redirects, legacy URL map verified (no chains), backups + restore rehearsal, rollback plan approved
- [ ] Owner sign-offs recorded in Admin → Release gate
- [ ] Production: `DEPLOY_ENV=production`, `SITE_URL=https://<brand domain>`, then `INDEXING_APPROVED=true`; submit sitemaps in Search Console; verify real share previews
