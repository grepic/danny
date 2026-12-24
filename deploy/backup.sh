#!/usr/bin/env bash
# Nightly backup: MariaDB dump + media volume. Run from the repo dir via cron, e.g.
#   15 3 * * * cd /opt/destin && ./deploy/backup.sh >> /var/log/destin-backup.log 2>&1
set -euo pipefail
OUT="${BACKUP_DIR:-/var/backups/destin}"; STAMP=$(date +%F-%H%M); mkdir -p "$OUT"; umask 077
docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb-dump -udestin --single-transaction destin' | gzip > "$OUT/db-$STAMP.sql.gz"
docker run --rm -v destin_media:/data:ro -v "$OUT":/out busybox tar czf "/out/media-$STAMP.tgz" -C /data .
find "$OUT" -type f -mtime +30 -delete
echo "backup ok $STAMP"
