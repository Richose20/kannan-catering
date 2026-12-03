#!/usr/bin/env bash
set -euo pipefail
export NODE_ENV=development
export CHROMIUM_PATH="${CHROMIUM_PATH:-$(command -v chromium || true)}"
if [[ -n "${REPLIT_DEV_DOMAIN:-}" ]]; then
  export PUBLIC_URL="https://${REPLIT_DEV_DOMAIN}"
  export CORS_ORIGINS="${CORS_ORIGINS:+${CORS_ORIGINS},}https://${REPLIT_DEV_DOMAIN}${REPLIT_EXPO_DEV_DOMAIN:+,https://${REPLIT_EXPO_DEV_DOMAIN}}"
fi
pnpm run build
exec pnpm run start
