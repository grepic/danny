# Shared by the scripts in deploy/. Finds out how the sites were installed and reads .env without executing it.
cd "$(dirname "${BASH_SOURCE[0]}")/.."
envval() { { grep -m1 "^$1=" .env 2>/dev/null || true; } | cut -d= -f2-; }
die() { echo "ERROR: $*" >&2; exit 1; }
[ -f .env ] || die "no .env in $(pwd)"
# Docker installs have no DATABASE_URL in .env (compose builds it from DB_PASSWORD).
DATABASE_URL="${DATABASE_URL:-$(envval DATABASE_URL)}"
if [ -n "$DATABASE_URL" ]; then KIND=native; else KIND=docker; fi
MEDIA="${MEDIA_STORAGE_DIR:-$(envval MEDIA_STORAGE_DIR)}"; MEDIA="${MEDIA:-$(pwd)/.media-storage}"
BACKUP_DIR="${BACKUP_DIR:-$(envval BACKUP_DIR)}"; BACKUP_DIR="${BACKUP_DIR:-/var/backups/destin}"
PASSFILE="${BACKUP_PASSPHRASE_FILE:-$(envval BACKUP_PASSPHRASE_FILE)}"
COPY_TO="${BACKUP_COPY_TO:-$(envval BACKUP_COPY_TO)}"

# Password goes through a private file, never through the command line (visible in ps).
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
if [ "$KIND" = native ]; then
  DATABASE_URL="$DATABASE_URL" DATABASE_SSL="$(envval DATABASE_SSL)" node -e '
    const u = new URL(process.env.DATABASE_URL), q = (s) => JSON.stringify(decodeURIComponent(s));
    console.log(`[client]\nhost=${q(u.hostname)}\nport=${u.port || 3306}\nuser=${q(u.username)}\npassword=${q(u.password)}` + (process.env.DATABASE_SSL === "require" ? "\nssl" : ""));
  ' > "$WORK/my.cnf"
  DBNAME="$(DATABASE_URL="$DATABASE_URL" node -p 'decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1))')"
fi
pick() { command -v "$1" 2>/dev/null || command -v "$2" 2>/dev/null || die "$1 or $2 is not installed"; }
db_dump() {
  if [ "$KIND" = docker ]; then docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb-dump -udestin --single-transaction --no-tablespaces destin'
  else "$(pick mariadb-dump mysqldump)" --defaults-extra-file="$WORK/my.cnf" --single-transaction --no-tablespaces "$DBNAME"; fi
}
db_sql() { # SQL on stdin
  if [ "$KIND" = docker ]; then docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb -udestin --batch --skip-column-names destin'
  else "$(pick mariadb mysql)" --defaults-extra-file="$WORK/my.cnf" --batch --skip-column-names "$DBNAME"; fi
}
# Runs a shell command inside the shared media folder.
in_media() {
  if [ "$KIND" = docker ]; then docker compose run --rm -T --no-deps --entrypoint sh aloha -c "cd /data/media && $1"
  else (cd "$MEDIA" && sh -c "$1"); fi
}
