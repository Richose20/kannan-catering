#!/bin/sh
set -e
# Apply database migrations, import the menu (idempotent) and create the first Super Admin (only if absent), then start the API.
node dist/db/migrate.js
node dist/db/seed.js
exec node dist/server.js
