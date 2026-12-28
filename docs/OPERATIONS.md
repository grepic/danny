# Operations: deployment, redirects, backups, rollback, incidents

## Topology (recommended)
- `alohapontoonrentals.com` → app `aloha` (own process/container, `SITE_URL=https://alohapontoonrentals.com`)
- `rentboatsdestinfl.com` → app `rent-boats` (`SITE_URL=https://rentboatsdestinfl.com`)
- private hostname (VPN / IP allow-list + HTTPS) → app `admin`. Never expose the admin on a brand domain.
- One MySQL 8 / MariaDB 10.6+ (managed or self-hosted, TLS: `DATABASE_SSL=require`), one shared media directory/volume
  (`MEDIA_STORAGE_DIR`) mounted read-write by all three apps (the public ones keep their last published copy there).
- Reverse proxy terminates TLS, redirects http→https and www→apex (see `deploy/nginx.example.conf`), sets
  `X-Forwarded-For`; set `TRUST_PROXY=true` only behind that proxy.

## Environments
| | development | staging (private) | production |
|---|---|---|---|
| `DEPLOY_ENV` | development | staging | production |
| Indexing | off | off (+ `SITE_PASSWORD`) | only with `INDEXING_APPROVED=true` |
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
| Command | What it does |
|---|---|
| `./deploy/backup.sh` | Database + photos into `BACKUP_DIR` (default `/var/backups/destin`), Docker and native. Fails loudly when the dump is incomplete or a photo is missing. Removes own files older than 30 days |
| `./deploy/restore.sh` | Lists backups; `./deploy/restore.sh <date> --yes` replaces the database and adds the photos |
| `./deploy/daily.sh` | Backup → deletion of old enquiries → check. `install.sh` runs it every night (`/etc/cron.d/destin`, log `/var/log/destin-daily.log`) |

- **Encryption:** put a long passphrase into a root-only file and its path into `BACKUP_PASSPHRASE_FILE`. Keep the passphrase elsewhere as well: without it the backups are lost.
- **Copy on another machine:** `BACKUP_COPY_TO=user@host:/path` (rsync over SSH key). Without it a lost server means lost backups; the script says so every time.
- Rehearse the restore on a test server every quarter and note the date.
- Editorial JSON: Admin → Backup (or `pnpm db:backup` / `pnpm db:restore <file>`), excludes users/inquiries by design.

## Deleting old enquiries
Set `INQUIRY_RETENTION_DAYS` (at least 30) once the owner has approved the period in the privacy text; empty = nothing is deleted.
Try it with `pnpm inquiries:purge -- --dry-run`. Backups keep deleted enquiries for up to 30 more days — the privacy text should say so.

## Maintenance and outages
- `./deploy/maintenance.sh on` / `off`: both sites answer 503 with a short notice, `Retry-After` and no caching. Admin and draft previews work.
- Database down: the sites keep showing the last published texts, prices and photos (`.last-published-<brand>.json` in the media folder, public content only) and the contact form is replaced by phone and e-mail. If that copy does not exist yet, they answer 503 — never the built-in original values.

## Monitoring
`https://<domain>/healthz/` answers 200, or 503 when the database is unreachable. Watch it with an outside service, and run `./deploy/check.sh`
(sites, admin, last backup, disk) from cron with an alert of your choice. Neither is set up automatically.

## Private preview and HTTPS memory
- `SITE_PASSWORD`: both public sites ask for it (any user name), photos and API included. The installer sets one when no domains are given. Remove it and restart at launch.
- HSTS starts at one day. Once HTTPS has worked for a few weeks on **all** subdomains, set `HSTS_MAX_AGE=31536000` and `HSTS_SUBDOMAINS=true`.

## Checks before a release
`.github/workflows/ci.yml` runs audit, lint, types, unit, build and e2e on each push. By hand also `pnpm sbom` (packages and licences) and, with photos on the sites,
`node scripts/check-image-sizes.mjs http://localhost:3001 http://localhost:3002`.

## Rollback
Before each update run `./deploy/backup.sh` and keep the previous folder/ZIP. To go back: `docker tag destin-aloha destin-aloha:previous` (likewise `destin-rent-boats`, `destin-admin`)
before the build and re-tag afterwards, or start the services from the previous folder. DB migrations are additive. Roll back app containers first; restore DB only if a
migration corrupted data (restore from the pre-deploy dump). DNS rollback to the legacy hosts remains possible until
the owner approves decommissioning.

## Incident response (summary)
1. Contain: disable booking links (`BOOKING_LINKS=disabled`), revoke sessions (`DELETE FROM sessions`), rotate secrets.
2. Assess with the audit log (`audit_log`) and proxy logs (no PII in app logs). 3. Notify the owner; follow legal
obligations for personal data. 4. Fix, redeploy, document in CHANGELOG.

## Dependency hygiene
`pnpm audit` monthly; lockfile committed; update Next.js/React minor versions after reading `node_modules/next/dist/docs`.
