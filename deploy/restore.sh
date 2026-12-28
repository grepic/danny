#!/usr/bin/env bash
# Restores one backup: ./deploy/restore.sh 2026-12-28-031500 --yes
# REPLACES the current database content and adds the photos of the backup. Make a fresh backup first (deploy/backup.sh).
set -euo pipefail
. "$(dirname "$0")/common.sh"
STAMP="${1:-}"
if [ -z "$STAMP" ]; then echo "Usage: $0 <date> --yes   Available:"; ls "$BACKUP_DIR" 2>/dev/null | sed -n 's/^db-\(.*\)\.sql\.gz.*/  \1/p'; exit 2; fi
[ "${2:-}" = "--yes" ] || die "this replaces the current database; add --yes to confirm"
fetch() { # name → checked file in $WORK
  local src="$BACKUP_DIR/$1"
  if [ -f "$src" ]; then cp "$src" "$WORK/$1"
  elif [ -f "$src.enc" ]; then openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$PASSFILE" -in "$src.enc" -out "$WORK/$1" || die "wrong passphrase"
  else die "$src not found"; fi
  gzip -t "$WORK/$1" || die "$1 is damaged"
}
# Both files are checked before anything is changed.
fetch "db-$STAMP.sql.gz"; fetch "media-$STAMP.tgz"
gzip -dc "$WORK/db-$STAMP.sql.gz" | db_sql
in_media 'tar xzf -' < "$WORK/media-$STAMP.tgz"
echo "restored $STAMP: $(echo 'SELECT count(*) FROM media_assets' | db_sql) photos in the database. Check the sites and the admin now."
