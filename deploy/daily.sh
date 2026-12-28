#!/usr/bin/env bash
# Nightly job (installed by install.sh as /etc/cron.d/destin): backup first, then deletion of old enquiries, then a check.
set -uo pipefail
cd "$(dirname "$0")/.."
echo "== $(date -u +%FT%TZ)"
./deploy/backup.sh || { echo "ERROR: backup failed — nothing was deleted"; exit 1; }
if grep -q '^DATABASE_URL=.' .env; then node --env-file=.env --experimental-strip-types packages/db/scripts/purge-inquiries.ts
else docker compose run --rm -T --no-deps admin node --experimental-strip-types packages/db/scripts/purge-inquiries.ts; fi || echo "ERROR: enquiries were not cleaned up"
./deploy/check.sh
