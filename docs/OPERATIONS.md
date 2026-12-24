# Operations: deployment, redirects, backups, rollback, incidents

## Topology (recommended)
- `alohapontoonrentals.com` → app `aloha` (own process/container, `SITE_URL=https://alohapontoonrentals.com`)
- `rentboatsdestinfl.com` → app `rent-boats` (`SITE_URL=https://rentboatsdestinfl.com`)
- private hostname (VPN / IP allow-list + HTTPS) → app `admin`. Never expose the admin on a brand domain.
- One MySQL 8 / MariaDB 10.6+ (managed or self-hosted, TLS: `DATABASE_SSL=require`), one shared media directory/volume
  (`MEDIA_STORAGE_DIR`) mounted read-write by admin and read-only by the public apps.
- Reverse proxy terminates TLS, redirects http→https and www→apex (see `deploy/nginx.example.conf`), sets
  `X-Forwarded-For`; set `TRUST_PROXY=true` only behind that proxy.

## Environments
| | development | staging (private) | production |
|---|---|---|---|
| `DEPLOY_ENV` | development | staging | production |
| Indexing | off | off (+ HTTP auth at proxy) | only with `INDEXING_APPROVED=true` |
| Mail | `MAIL_MODE=sink` | SMTP to test inbox | SMTP to owner inbox (form disabled if missing) |
| GA4 | empty | test property | authorized property |
| Design-system route | on | on | 404 |

Production fails closed: missing `HASH_SECRET`/`ADMIN_ENCRYPTION_KEY` throw, missing SMTP disables the form,
indexing stays off without the explicit flag.

## Deploy (container)
```bash
docker build --build-arg APP=aloha -t destin-aloha .     # likewise rent-boats, admin
docker compose up -d db && docker compose run --rm migrate
docker compose up -d aloha rent-boats admin
```
Or bare metal: `pnpm install --frozen-lockfile && pnpm build && pnpm db:migrate`, run each app with
`next start -p <port>` under systemd/pm2 with the env above.

## Redirects
`packages/core/src/redirects.ts` → applied by `next.config.ts` as 308. Before DNS cut-over: export legacy URLs from
Search Console (Pages + Links) and server logs, map each to the best final 200 route, add rules, run the e2e redirect
test and verify no chains. Remove nothing from the legacy sites until the map is approved.

## Backups & restore
- Database: nightly `mysqldump --single-transaction` / `mariadb-dump` (or a phpMyAdmin export) (encrypted, 30-day retention, off-site); monthly restore rehearsal into a scratch DB.
- Media: sync `MEDIA_STORAGE_DIR` (originals + variants) alongside the dump.
- Editorial JSON: Admin → Backup (or `pnpm db:backup` / `pnpm db:restore <file>`), excludes users/inquiries by design.
- Retention job for enquiries: call `purgeOldInquiries(days)` from a scheduled task once the period is approved.

## Rollback
Keep the previous image tag/build; DB migrations are additive. Roll back app containers first; restore DB only if a
migration corrupted data (restore from the pre-deploy dump). DNS rollback to the legacy hosts remains possible until
the owner approves decommissioning.

## Incident response (summary)
1. Contain: disable booking links (`BOOKING_LINKS=disabled`), revoke sessions (`DELETE FROM sessions`), rotate secrets.
2. Assess with the audit log (`audit_log`) and proxy logs (no PII in app logs). 3. Notify the owner; follow legal
obligations for personal data. 4. Fix, redeploy, document in CHANGELOG.

## Dependency hygiene
`pnpm audit` monthly; lockfile committed; update Next.js/React minor versions after reading `node_modules/next/dist/docs`.
