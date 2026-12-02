#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${REPLIT_DEV_DOMAIN:-}" ]]; then
  echo "REPLIT_DEV_DOMAIN is required to connect the phone app to the Replit API."
  exit 1
fi

export JWT_SECRET="${JWT_SECRET:-${SESSION_SECRET:?Add JWT_SECRET or SESSION_SECRET in Replit Secrets}}"
export NODE_ENV=development
export PORT=5001
export PUBLIC_URL="https://${REPLIT_DEV_DOMAIN}:3001"
export CORS_ORIGINS="https://${REPLIT_DEV_DOMAIN},http://127.0.0.1:5000,http://localhost:5000"
export DOWNLOADS_DIR="$PWD/downloads"
export CHROMIUM_PATH="${CHROMIUM_PATH:-$(command -v chromium)}"
export EXPO_PUBLIC_API_URL="$PUBLIC_URL"

(cd backend && npm run dev) &
backend_pid=$!
cleanup() {
  kill "$backend_pid" 2>/dev/null || true
  wait "$backend_pid" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

for _ in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:5001/health >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
if ! curl -fsS http://127.0.0.1:5001/health >/dev/null 2>&1; then
  echo "The API did not become ready on port 5001."
  exit 1
fi

cd mobile
npx expo start --tunnel --go --port 5000
