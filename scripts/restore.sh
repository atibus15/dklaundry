#!/usr/bin/env bash
# Restore the database (and optionally uploads) from backups made by backup.sh.
#   ./scripts/restore.sh backups/db-20261216-023000.dump [backups/uploads-20261216-023000.tar.gz]
# WARNING: replaces all current data.
set -euo pipefail
cd "$(dirname "$0")/.."

DB_FILE="${1:?Usage: restore.sh <db-dump> [uploads-tar.gz]}"
UP_FILE="${2:-}"
[ -f "$DB_FILE" ] || { echo "Not found: $DB_FILE"; exit 1; }
[ -z "$UP_FILE" ] || [ -f "$UP_FILE" ] || { echo "Not found: $UP_FILE"; exit 1; }

read -r -p "This will REPLACE the current database${UP_FILE:+ and uploads}. Type 'restore' to continue: " answer
[ "$answer" = "restore" ] || { echo "Aborted."; exit 1; }

echo "→ Stopping the app"
docker compose stop app nginx

echo "→ Restoring database from $DB_FILE"
docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --single-transaction' < "$DB_FILE"

if [ -n "$UP_FILE" ]; then
  echo "→ Restoring uploads from $UP_FILE"
  docker compose run --rm --no-deps -T --entrypoint sh app -c "find /app/uploads -mindepth 1 -delete && tar -xzf - -C /app/uploads" < "$UP_FILE"
fi

echo "→ Applying any newer migrations and starting the app"
docker compose run --rm migrate
docker compose up -d app nginx
echo "✔ Restore complete"
