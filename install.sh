#!/usr/bin/env bash
# Destin installer — Aloha Pontoon Rentals + Rent Boats Destin FL + private admin.
#
#   ./install.sh check                       # is this server ready? (changes nothing)
#   ./install.sh docker [options]            # Docker + MariaDB in containers (simplest on a VPS)
#   ./install.sh native [options]            # Node.js directly on the server (MySQL/MariaDB optional)
#
# Options
#   --domain-aloha  example.com      public domain of Aloha        (omit for private/staging by IP)
#   --domain-rent   example.com      public domain of Rent Boats
#   --owner-email   you@example.com  create the first admin owner (asks for a password)
#   --owner-name    "Name"
#   --nginx                          write an nginx reverse-proxy config (needs domains) and reload nginx
#   --certbot --email you@example.com  also request HTTPS certificates (DNS must already point here)
#   --no-db                          native only: run without a database (public pages from built-in content;
#                                    no admin, no contact form — visitors see call/e-mail instead)
#   --create-db                      native only: create a local MySQL/MariaDB user+database (needs root)
#   --db-url mysql://user:pass@host:3306/db   native only: use an existing MySQL/MariaDB database, e.g. one made in
#                                    the hosting panel / phpMyAdmin (URL-encode special characters in the password)
#   --db-ssl                         require TLS to the database
#   --no-systemd                     native only: do not install systemd services (start with `pnpm start`)
#   --force-env                      regenerate .env (the old one is kept as .env.bak.<time>)
#
# Safe defaults: INDEXING_APPROVED=false (sites stay noindex, no sitemap) until the release gate passes.
set -euo pipefail

cd "$(dirname "$0")"
ROOT="$(pwd)"
MODE="${1:-help}"; [ $# -gt 0 ] && shift || true

DOM_ALOHA=""; DOM_RENT=""; OWNER_EMAIL=""; OWNER_NAME="Owner"; NGINX=0; CERTBOT=0; CERT_EMAIL=""
NO_DB=0; CREATE_DB=0; DB_URL=""; DB_SSL=0; NO_SYSTEMD=0; FORCE_ENV=0
while [ $# -gt 0 ]; do
  case "$1" in
    --domain-aloha) DOM_ALOHA="$2"; shift 2;;
    --domain-rent) DOM_RENT="$2"; shift 2;;
    --owner-email) OWNER_EMAIL="$2"; shift 2;;
    --owner-name) OWNER_NAME="$2"; shift 2;;
    --email) CERT_EMAIL="$2"; shift 2;;
    --db-url) DB_URL="$2"; shift 2;;
    --nginx) NGINX=1; shift;; --certbot) CERTBOT=1; shift;;
    --no-db) NO_DB=1; shift;; --create-db) CREATE_DB=1; shift;; --db-ssl) DB_SSL=1; shift;;
    --no-systemd) NO_SYSTEMD=1; shift;; --force-env) FORCE_ENV=1; shift;;
    -h|--help) MODE=help; shift;;
    *) echo "Unknown option: $1" >&2; exit 2;;
  esac
done

c_ok=$'\e[32m'; c_bad=$'\e[31m'; c_dim=$'\e[2m'; c_off=$'\e[0m'
log() { printf '%s==>%s %s\n' "$c_ok" "$c_off" "$*"; }
warn() { printf '%sWARN%s %s\n' "$c_bad" "$c_off" "$*" >&2; }
die() { printf '%sERROR%s %s\n' "$c_bad" "$c_off" "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
SUDO=""; [ "$(id -u)" -ne 0 ] && have sudo && SUDO="sudo"
secret() { openssl rand -hex 32; }
valid_domain() { [[ "$1" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]]; }

node_ok() { have node && node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=9)?0:1)'; }

cmd_check() {
  local bad=0
  chk() { if eval "$2"; then printf '  %sOK%s   %s\n' "$c_ok" "$c_off" "$1"; else printf '  %sMISS%s %s  %s(%s)%s\n' "$c_bad" "$c_off" "$1" "$c_dim" "$3" "$c_off"; bad=1; fi; }
  echo "Server check ($(uname -sr))"
  chk "Docker + compose plugin  (for ./install.sh docker)" "have docker && docker compose version >/dev/null 2>&1" "install: https://docs.docker.com/engine/install/"
  chk "Node.js >= 22.9          (for ./install.sh native)" "node_ok" "install Node 22 LTS"
  chk "corepack / pnpm 10       (for native)" "have corepack || have pnpm" "comes with Node: corepack enable"
  chk "openssl                  (secrets)" "have openssl" "apt install openssl"
  chk "MySQL/MariaDB client     (optional: local DB)" "have mariadb || have mysql" "apt install mariadb-server — or use --db-url / --no-db"
  chk "nginx                    (optional: HTTPS proxy)" "have nginx" "apt install nginx"
  chk "free port 3001/3002/3010" "! (have ss && ss -ltn | grep -qE ':(3001|3002|3010)\\s')" "something already listens on these ports"
  echo "Disk: $(df -h . | awk 'NR==2{print $4" free"}'), RAM: $(awk '/MemTotal/{printf "%.1f GB", $2/1048576}' /proc/meminfo 2>/dev/null || echo '?')  (recommended: 2 vCPU, 4 GB RAM, 20 GB free)"
  echo "Note: classic PHP-only shared hosting cannot run this. You need a VPS/cloud server (root access) or a host with Node.js >= 22.9."
  [ $bad -eq 0 ] && echo "All required tools present." || echo "Some tools are missing; the matching mode needs them."
}

write_env() {
  if [ -f .env ] && [ $FORCE_ENV -eq 0 ]; then log ".env already exists — keeping it (use --force-env to regenerate)"; return; fi
  [ -f .env ] && cp .env ".env.bak.$(date +%s)"
  have openssl || die "openssl is required to generate secrets"
  local env_name="staging" scheme="http" a_url r_url trust="false" secure="false" ip
  ip="$(hostname -I 2>/dev/null | awk '{print $1}')"; ip="${ip:-localhost}"
  if [ -n "$DOM_ALOHA" ] && [ -n "$DOM_RENT" ]; then
    valid_domain "$DOM_ALOHA" && valid_domain "$DOM_RENT" || die "Invalid domain name"
    env_name="production"; scheme="https"; trust="true"; secure="true"
    a_url="https://$DOM_ALOHA"; r_url="https://$DOM_RENT"
  else
    warn "No domains given: installing as private STAGING ($ip:3001 / :3002). Sites stay noindex."
    a_url="http://$ip:3001"; r_url="http://$ip:3002"
  fi
  DBPASS="${DBPASS:-$(secret)}"
  umask 077
  cat > .env <<EOF
# Generated by install.sh on $(date -u +%FT%TZ). Never commit this file.
DEPLOY_ENV=$env_name
TRUST_PROXY=$trust
ADMIN_COOKIE_SECURE=$secure
ALOHA_PUBLIC_URL=$a_url
RENT_BOATS_PUBLIC_URL=$r_url
ADMIN_PUBLIC_URL=http://localhost:3010
INDEXING_APPROVED=false
LEGAL_APPROVED=false
BOOKING_LINKS=published
DB_PASSWORD=$DBPASS
MEDIA_STORAGE_DIR=$ROOT/.media-storage
HASH_SECRET=$(secret)
ADMIN_ENCRYPTION_KEY=$(secret)
PREVIEW_SECRET=$(secret)
ADMIN_REQUIRE_MFA=true
MAIL_MODE=
SMTP_URL=
MAIL_FROM=
INQUIRY_RECIPIENT_ALOHA=
INQUIRY_RECIPIENT_RENT_BOATS=
INQUIRY_RETENTION_DAYS=
NEXT_PUBLIC_GA4_ID=
EOF
  mkdir -p "$ROOT/.media-storage"
  [ "$env_name" = "staging" ] && echo "MAIL_MODE=sink" >> .env
  log "wrote .env (chmod 600). Edit SMTP_URL / recipients later to enable the contact form."
}

# Without domains the sites are reachable at the server's address, so they always get a password (also with an older .env).
protect_preview() {
  [ -z "$DOM_ALOHA" ] && [ "$(envval DEPLOY_ENV)" != "production" ] && [ -z "$(envval SITE_PASSWORD)" ] || return 0
  set_env SITE_PASSWORD "$(openssl rand -hex 8)"
}

set_env() { # set_env KEY VALUE  (replace or append in .env)
  local k="$1" v="$2"
  if grep -q "^$k=" .env; then local tmp; tmp="$(mktemp)"; awk -v k="$k" -v v="$v" 'BEGIN{FS=OFS="="} $1==k{print k"="v; next} {print}' .env > "$tmp" && cat "$tmp" > .env && rm -f "$tmp"; else echo "$k=$v" >> .env; fi
}
db_root() { local bin=mysql; have mariadb && bin=mariadb; $SUDO "$bin" --batch --skip-column-names; } # SQL on stdin, as the server's root (unix socket)
envval() { { grep -m1 "^$1=" .env || true; } | cut -d= -f2-; }

create_owner() {
  [ -n "$OWNER_EMAIL" ] || { log "Skipping owner creation (pass --owner-email to create it, or run: pnpm admin:create-owner -- --email you@example.com)"; return; }
  log "creating the first admin owner ($OWNER_EMAIL)"
  if [ "$MODE" = docker ]; then
    $SUDO docker compose run --rm admin node --experimental-strip-types packages/db/scripts/create-owner.ts --email "$OWNER_EMAIL" --name "$OWNER_NAME"
  else
    ( set -a; . ./.env; set +a; pnpm admin:create-owner -- --email "$OWNER_EMAIL" --name "$OWNER_NAME" )
  fi
}

write_nginx() {
  [ $NGINX -eq 1 ] || return 0
  [ -n "$DOM_ALOHA" ] && [ -n "$DOM_RENT" ] || die "--nginx needs --domain-aloha and --domain-rent"
  have nginx || die "nginx is not installed (apt install nginx)"
  local f=/etc/nginx/sites-available/destin
  log "writing $f"
  { cat <<'EOF'
# Finished pages are kept for a minute (the sites say so in Cache-Control), so a published change is visible within about a minute.
proxy_cache_path /var/cache/nginx/destin levels=1:2 keys_zone=destin:10m max_size=1g inactive=7d use_temp_path=off;
EOF
  for pair in "$DOM_ALOHA:3001" "$DOM_RENT:3002"; do d="${pair%%:*}"; p="${pair##*:}"; cat <<EOF
server { listen 80; server_name www.$d; return 301 \$scheme://$d\$request_uri; }
server {
  listen 80; server_name $d; client_max_body_size 64k;
  gzip on; gzip_vary on; gzip_types text/css application/javascript text/javascript application/json image/svg+xml application/xml;
  location / {
    proxy_pass http://127.0.0.1:$p; proxy_http_version 1.1;
    proxy_set_header Host \$host; proxy_set_header X-Forwarded-Host \$host; proxy_set_header X-Forwarded-Proto \$scheme; proxy_set_header X-Forwarded-For \$remote_addr;
    proxy_cache destin; proxy_cache_key \$scheme\$host\$request_uri; proxy_cache_lock on; proxy_cache_background_update on;
    proxy_cache_use_stale updating error timeout http_502 http_504;   # not 503: that is the maintenance page
    proxy_cache_bypass \$cookie___prerender_bypass; proxy_no_cache \$cookie___prerender_bypass;   # draft previews
    add_header X-Cache \$upstream_cache_status;
  }
}
EOF
  done; } | $SUDO tee "$f" >/dev/null
  $SUDO mkdir -p /var/cache/nginx
  $SUDO ln -sf "$f" /etc/nginx/sites-enabled/destin
  $SUDO nginx -t && $SUDO systemctl reload nginx
  if [ $CERTBOT -eq 1 ]; then
    have certbot || die "certbot is not installed (apt install certbot python3-certbot-nginx)"
    [ -n "$CERT_EMAIL" ] || die "--certbot needs --email"
    $SUDO certbot --nginx --non-interactive --agree-tos -m "$CERT_EMAIL" -d "$DOM_ALOHA" -d "www.$DOM_ALOHA" -d "$DOM_RENT" -d "www.$DOM_RENT" --redirect
  else
    log "HTTPS not requested. Run later: sudo certbot --nginx -d $DOM_ALOHA -d www.$DOM_ALOHA -d $DOM_RENT -d www.$DOM_RENT"
  fi
  log "The admin (port 3010) is intentionally NOT exposed. Open it through an SSH tunnel: ssh -L 3010:127.0.0.1:3010 user@server"
}

cmd_docker() {
  have docker && docker compose version >/dev/null 2>&1 || die "Docker with the compose plugin is required (see ./install.sh check)"
  write_env
  protect_preview
  [ -n "$DOM_ALOHA" ] && set_env BIND_ADDR 127.0.0.1 || set_env BIND_ADDR 0.0.0.0
  log "building images (several minutes the first time)"
  $SUDO docker compose build
  $SUDO docker compose up -d db
  $SUDO docker compose run --rm migrate
  create_owner
  $SUDO docker compose up -d aloha rent-boats admin
  write_nginx
  install_daily
  summary
}

cmd_native() {
  node_ok || die "Node.js >= 22.9 is required (install Node 22 LTS)"
  have corepack && corepack enable >/dev/null 2>&1 || true
  have pnpm || die "pnpm not found (corepack enable, or npm i -g pnpm@10)"
  write_env
  protect_preview
  if [ $NO_DB -eq 1 ]; then
    set_env DATABASE_URL ""
    log "database-free mode: public pages from built-in content; admin and contact form are off"
  elif [ -n "$DB_URL" ]; then
    [[ "$DB_URL" =~ ^(mysql|mariadb):// ]] || die "--db-url must start with mysql://"
    set_env DATABASE_URL "$DB_URL"; if [ $DB_SSL -eq 1 ]; then set_env DATABASE_SSL require; fi
  elif [ $CREATE_DB -eq 1 ]; then
    have mariadb || have mysql || die "MySQL/MariaDB client not found (apt install mariadb-server)"
    local pw dbu dbn; pw="$(envval DB_PASSWORD)"; dbu="${DESTIN_DB_USER:-destin}"; dbn="${DESTIN_DB_NAME:-destin}"
    [ -n "$pw" ] || { pw="$(secret)"; set_env DB_PASSWORD "$pw"; }
    [[ "$dbu$dbn" =~ ^[A-Za-z0-9_]+$ ]] || die "Database user/name may contain only letters, digits and _"
    log "creating/updating local MySQL/MariaDB user '$dbu' and database '$dbn'"
    db_root <<SQL || die "Could not create the database (is the server running, and are you root?)"
CREATE DATABASE IF NOT EXISTS \`$dbn\` CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS '$dbu'@'localhost' IDENTIFIED BY '$pw';
CREATE USER IF NOT EXISTS '$dbu'@'127.0.0.1' IDENTIFIED BY '$pw';
ALTER USER '$dbu'@'localhost' IDENTIFIED BY '$pw';
ALTER USER '$dbu'@'127.0.0.1' IDENTIFIED BY '$pw';
GRANT ALL PRIVILEGES ON \`$dbn\`.* TO '$dbu'@'localhost';
GRANT ALL PRIVILEGES ON \`$dbn\`.* TO '$dbu'@'127.0.0.1';
SQL
    set_env DATABASE_URL "mysql://$dbu:$pw@127.0.0.1:3306/$dbn"
  else
    die "Choose a database: --create-db (local MySQL/MariaDB), --db-url mysql://… (existing), or --no-db"
  fi
  for a in aloha rent-boats admin; do ln -sf ../../.env "apps/$a/.env"; done
  log "installing dependencies"
  pnpm install --frozen-lockfile
  log "building (a few minutes)"
  ( set -a; . ./.env; set +a; pnpm build )
  if [ $NO_DB -eq 0 ]; then ( set -a; . ./.env; set +a; pnpm db:migrate ); create_owner; fi
  if [ $NO_SYSTEMD -eq 0 ] && have systemctl && [ -d /run/systemd/system ]; then install_systemd; else log "start manually: set -a; . ./.env; set +a; pnpm start"; fi
  write_nginx
  install_daily
  summary
}

install_systemd() {
  local user="${SUDO_USER:-$(id -un)}" node_dir host="0.0.0.0"
  node_dir="$(dirname "$(command -v node)")"
  [ -n "$DOM_ALOHA" ] && host="127.0.0.1"
  log "installing systemd services (run as user '$user')"
  for spec in "aloha:3001:$host:$(envval ALOHA_PUBLIC_URL)" "rent-boats:3002:$host:$(envval RENT_BOATS_PUBLIC_URL)" "admin:3010:127.0.0.1:"; do
    IFS=: read -r app port bind url <<<"$spec"
    $SUDO tee "/etc/systemd/system/destin-$app.service" >/dev/null <<EOF
[Unit]
Description=Destin $app
After=network.target mariadb.service mysql.service

[Service]
Type=simple
User=$user
WorkingDirectory=$ROOT/apps/$app
EnvironmentFile=$ROOT/.env
$( [ -n "$url" ] && echo "Environment=SITE_URL=$url" )
Environment=NODE_ENV=production
Environment=PATH=$node_dir:/usr/local/bin:/usr/bin:/bin
ExecStart=$ROOT/apps/$app/node_modules/.bin/next start -p $port -H $bind
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
  done
  $SUDO systemctl daemon-reload
  $SUDO systemctl enable --now destin-aloha destin-rent-boats destin-admin
}

# Nightly backup, retention and health check. Output goes to the log; cron mails nothing by itself.
install_daily() {
  if [ $NO_DB -eq 1 ] || [ $NO_SYSTEMD -eq 1 ]; then return 0; fi
  if [ ! -d /etc/cron.d ]; then warn "cron not found: run deploy/daily.sh every night yourself (backup, retention)"; return 0; fi
  log "installing the nightly job /etc/cron.d/destin"
  $SUDO tee /etc/cron.d/destin >/dev/null <<EOF
PATH=$(dirname "$(command -v node || echo /usr/bin/node)"):/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
15 3 * * * root cd '$ROOT' && ./deploy/daily.sh >> /var/log/destin-daily.log 2>&1
EOF
}

summary() {
  echo
  log "Done."
  echo "  Aloha:       $(envval ALOHA_PUBLIC_URL)"
  echo "  Rent Boats:  $(envval RENT_BOATS_PUBLIC_URL)"
  if [ -n "$(envval SITE_PASSWORD)" ]; then echo "  Password:    $(envval SITE_PASSWORD)   (both sites ask for it; any user name. SITE_PASSWORD in .env)"; fi
  if [ -f /etc/cron.d/destin ]; then echo "  Backups:     /var/backups/destin every night; copy them to another place too — docs/OPERATIONS.md"
  else echo "  Backups:     NOT scheduled — run deploy/daily.sh every night (docs/OPERATIONS.md)"; fi
  echo "  Admin:       http://127.0.0.1:3010 on the server (SSH tunnel: ssh -L 3010:127.0.0.1:3010 user@server)"
  echo "  Indexing:    OFF (INDEXING_APPROVED=false) — sites carry noindex until 'pnpm release:gate' passes and the owner approves."
  echo "  Next steps:  OWNER-INPUTS.md (photos, facts, SMTP, FareHarbor) · docs/NASAZENI-CZ.md"
}

case "$MODE" in
  check) cmd_check;;
  docker) cmd_docker;;
  native) cmd_native;;
  *) sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//';;
esac
