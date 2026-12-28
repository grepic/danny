#!/usr/bin/env bash
# Shows "We'll be right back" (status 503) on both public sites: ./deploy/maintenance.sh on | off
# Works at once, without a restart. The admin and signed draft previews keep working.
set -euo pipefail
. "$(dirname "$0")/common.sh"
CACHE=/var/cache/nginx/destin
case "${1:-}" in
  on)
    [ "$KIND" = docker ] || mkdir -p "$MEDIA"
    in_media 'touch maintenance'
    # Stored pages would otherwise be shown instead of the notice.
    if [ -d "$CACHE" ]; then find "$CACHE" -type f -delete 2>/dev/null || echo "note: run as root, the nginx cache in $CACHE could not be cleared"; fi
    echo "maintenance ON";;
  off) in_media 'rm -f maintenance'; echo "maintenance OFF";;
  *) echo "Usage: $0 on|off"; exit 2;;
esac
