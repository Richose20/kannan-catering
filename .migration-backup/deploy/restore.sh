#!/usr/bin/env bash
# Usage: restore.sh /var/backups/kannan/db-YYYYMMDD-HHMMSS.dump   (DESTROYS current data in the target database)
set -euo pipefail
[ $# -eq 1 ] || { echo "usage: $0 <dump file>"; exit 1; }
APP_DIR="${APP_DIR:-/srv/kannan/backend}"; set -a; . "$APP_DIR/.env"; set +a
read -r -p "This replaces ALL data in the database. Type YES to continue: " a; [ "$a" = "YES" ] || exit 1
pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" "$1"
echo "restored $1"
