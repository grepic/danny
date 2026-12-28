#!/usr/bin/env bash
# Backup of the database and the photos, for both kinds of installation. Every backup is checked; a doubtful one fails loudly.
# Settings in .env: BACKUP_DIR, BACKUP_PASSPHRASE_FILE (encrypts the files), BACKUP_COPY_TO (rsync target on another machine).
set -euo pipefail
. "$(dirname "$0")/common.sh"
umask 077; mkdir -p "$BACKUP_DIR"; STAMP="$(date +%F-%H%M%S)"

db_dump | gzip > "$WORK/db.sql.gz"
# The last line is written only when the dump is complete.
gzip -dc "$WORK/db.sql.gz" | tail -n 3 | grep -q 'Dump completed' || die "the database dump is not complete"
echo 'SELECT storage_key FROM media_assets' | db_sql | sort > "$WORK/known"

in_media 'tar czf - --exclude=./maintenance --exclude="./.last-published-*" .' > "$WORK/media.tgz"
# Every photo of the database must be in the archive, not just as many files.
tar tzf "$WORK/media.tgz" | sed -n 's#^\./\(.*\)/original\..*#\1#p' | sort > "$WORK/saved"
missing="$(comm -23 "$WORK/known" "$WORK/saved" | wc -l)"
[ "$missing" -eq 0 ] || die "$missing photos of the database are missing in the media folder — backup NOT saved"
photos="$(wc -l < "$WORK/known")"

for f in db.sql.gz media.tgz; do
  out="$BACKUP_DIR/${f%%.*}-$STAMP.${f#*.}"
  if [ -n "$PASSFILE" ]; then
    [ -s "$PASSFILE" ] || die "BACKUP_PASSPHRASE_FILE is empty or missing"
    openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass "file:$PASSFILE" -in "$WORK/$f" -out "$WORK/$f.enc"
    mv "$WORK/$f.enc" "$out.enc"
  else mv "$WORK/$f" "$out"; fi
done
if [ -n "$COPY_TO" ]; then rsync -a "$BACKUP_DIR"/{db,media}-"$STAMP".* "$COPY_TO/"; else echo "note: backups stay on this server only (set BACKUP_COPY_TO)"; fi
[ -n "$PASSFILE" ] || echo "note: backups are not encrypted (set BACKUP_PASSPHRASE_FILE)"
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*.sql.gz*' -o -name 'media-*.tgz*' \) -mtime +30 -delete
echo "backup ok $STAMP ($photos photos)"
