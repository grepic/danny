# Integration & credential checklist (nothing configured with real credentials)

| Integration | Status | Needed | Variables / location |
|---|---|---|---|
| FareHarbor | Published embed links active; mapping **unverified**; no API | Operator confirmation of each item URL, authorized test procedure, FareHarbor GA4 settings | `packages/core/src/catalog.ts` bookingTargets (status → `verified`) ; `BOOKING_LINKS` |
| SMTP (enquiry notifications) | Not configured (local sink only) | Provider account, sender domain SPF/DKIM, recipient inboxes | `SMTP_URL`, `MAIL_FROM`, `INQUIRY_RECIPIENT_*` |
| MySQL / MariaDB | Local only | Managed DB with TLS + backups | `DATABASE_URL`, `DATABASE_SSL` |
| GA4 | Not configured | Property IDs, consent approval | `NEXT_PUBLIC_GA4_ID`, `ANALYTICS_CROSS_DOMAINS` |
| Search Console | Not verified | DNS access | — |
| Google Maps | Link + on-request embed (no API key) | Confirm map pin | `brands.ts mapsUrl` |
| Google Business / Bing / Apple | Untouched | Manager access | `docs/LOCAL-SEO.md` |
| Ads / Meta | Not configured, no spend | Written authorization | — |
| Secrets | Generated per environment | `openssl rand -base64 48` | `HASH_SECRET`, `ADMIN_ENCRYPTION_KEY`, `PREVIEW_SECRET` |
