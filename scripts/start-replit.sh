#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Reuse the workspace's existing secret without copying it into a file.
export JWT_SECRET="${JWT_SECRET:-${SESSION_SECRET:?Add JWT_SECRET or SESSION_SECRET in Replit Secrets}}"
export NODE_ENV=development
export PORT=5000
export ADMIN_DIST="$PWD/admin/dist"
export CUSTOMER_DIST="$PWD/mobile/dist"
export DOWNLOADS_DIR="$PWD/downloads"
export CHROMIUM_PATH="${CHROMIUM_PATH:-$(command -v chromium)}"
if [[ -n "${REPLIT_DEV_DOMAIN:-}" ]]; then
  export PUBLIC_URL="https://$REPLIT_DEV_DOMAIN"
fi

NODE_ENV=production npm --prefix admin run build
NODE_ENV=production npm --prefix mobile run build:web
cd backend
exec npm run dev
