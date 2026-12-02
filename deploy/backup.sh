#!/usr/bin/env bash
# Nightly backup of the database and uploaded images. Keeps 14 days by default.
# Cron:  30 2 * * *  /srv/kannan/deploy/backup.sh >> /var/log/kannan-backup.log 2>&1
set -euo pipefail
APP_DIR="${APP_DIR:-/srv/kannan/backend}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/kannan}"
KEEP_DAYS="${KEEP_DAYS:-14}"
set -a; . "$APP_DIR/.env"; set +a
mkdir -p "$BACKUP_DIR"; umask 077
STAMP=$(date +%Y%m%d-%H%M%S)
pg_dump --format=custom --no-owner "$DATABASE_URL" -f "$BACKUP_DIR/db-$STAMP.dump"
tar -czf "$BACKUP_DIR/uploads-$STAMP.tar.gz" -C "$APP_DIR" uploads
# Verify the dump is readable before pruning older ones
pg_restore --list "$BACKUP_DIR/db-$STAMP.dump" >/dev/null
find "$BACKUP_DIR" -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) backup ok: db-$STAMP.dump"
# Optional off-site copy: set OFFSITE_RSYNC=user@host:/path
[ -n "${OFFSITE_RSYNC:-}" ] && rsync -a "$BACKUP_DIR/" "$OFFSITE_RSYNC/" && echo "offsite ok"
