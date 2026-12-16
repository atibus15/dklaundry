#!/usr/bin/env bash
# Back up the PostgreSQL database and uploaded images.
#   ./scripts/backup.sh                 # writes to ./backups
#   BACKUP_KEEP_DAYS=14 ./scripts/backup.sh
# Cron example (daily 2:30 AM):
#   30 2 * * * cd /opt/doublek && ./scripts/backup.sh >> /var/log/doublek-backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
DIR="backups"
mkdir -p "$DIR"
chmod 700 "$DIR"

DB_FILE="$DIR/db-$STAMP.dump"
UP_FILE="$DIR/uploads-$STAMP.tar.gz"

echo "→ Dumping database to $DB_FILE"
# Credentials are read inside the db container, so .env is never parsed by the shell.
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner' > "$DB_FILE"

echo "→ Archiving uploads to $UP_FILE"
docker compose exec -T app tar -czf - -C /app/uploads . > "$UP_FILE"

chmod 600 "$DB_FILE" "$UP_FILE"

# Sanity check: the dump must be a readable archive.
docker compose exec -T db pg_restore --list < "$DB_FILE" > /dev/null

echo "→ Removing backups older than $KEEP_DAYS days"
find "$DIR" -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime "+$KEEP_DAYS" -delete

echo "✔ Backup complete: $DB_FILE, $UP_FILE"
echo "  Tip: copy backups off the server (e.g. rclone/rsync) — a backup on the same disk is not enough."
