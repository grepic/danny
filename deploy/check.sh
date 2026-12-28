#!/usr/bin/env bash
# Are the sites, the database and the backups fine? Prints problems and ends with 1, so it can feed any alarm:
#   */5 * * * * cd /opt/destin && ./deploy/check.sh || <send an alert>
# It cannot report that the whole server is down — for that let an outside service watch https://<domain>/healthz/.
set -uo pipefail
. "$(dirname "$0")/common.sh"
bad=0; problem() { echo "PROBLEM: $*"; bad=1; }
for port in 3001 3002; do
  body="$(curl -s -m 10 "http://127.0.0.1:$port/healthz/")" || body="no answer"
  case "$body" in '{"ok":true'*) ;; *) problem "site on port $port: $body";; esac
done
[ "$(curl -s -m 10 -o /dev/null -w '%{http_code}' http://127.0.0.1:3010/login)" = 200 ] || problem "admin on port 3010 does not answer"
[ -n "$(find "$BACKUP_DIR" -maxdepth 1 -name 'db-*' -mmin -1560 2>/dev/null | head -1)" ] || problem "no backup from the last 26 hours in $BACKUP_DIR"
used="$(df -P . | awk 'NR==2{print $5+0}')"; [ "$used" -lt 90 ] || problem "disk is $used % full"
[ $bad -eq 0 ] && echo "all ok"
exit $bad
