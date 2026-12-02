# Kannan A to Z Catering on Replit

## Existing stack
- `backend/`: Node.js / TypeScript, Express, Drizzle, PostgreSQL.
- `admin/`: React / Vite staff portal.
- `mobile/`: Expo / React Native customer app, kept in its original structure.
- `preview/build.py` is a legacy export script tied to another machine. It is not the live application.

## Run
Use the **Start application** workflow, which runs `bash scripts/start-replit.sh`.
It builds the customer app and staff portal, then serves both with the existing
backend on `0.0.0.0:5000`.
The customer app opens at `/`, the staff portal is `/portal/`, and API health is
`/health`. Frontend requests use the same origin; no public localhost URLs are needed.

The first visit to `/portal/` asks the owner to create the Super Admin account.
No default account or demo bookings were created. Complete this setup before sharing
the development URL: the first person to complete it becomes the administrator.

## Environment
- `DATABASE_URL`: Replit-managed development PostgreSQL database.
- `JWT_SECRET`: optional dedicated signing secret; the development launcher uses the
  existing `SESSION_SECRET` if it is absent. Neither secret is stored in code.
- Chromium is installed through Nix. The launcher discovers `CHROMIUM_PATH` for PDF generation.
- The launcher sets development-only `PORT`, `ADMIN_DIST`, `DOWNLOADS_DIR`, and
  `PUBLIC_URL`. Production security settings are not changed.
- Email requires the existing `SMTP_*` configuration. Without it, email delivery is
  not configured; in-app functionality remains available.

## Dependencies and builds
Node.js 22 is required by the backend test runner. Each original app keeps its own
package manifest and npm lockfile; there is no root workspace migration.

```bash
npm ci --prefix backend
npm ci --prefix admin
npm --prefix admin run build
npm --prefix backend run build
```

## Database initialization
The development database was initialized once using the existing migrations and
menu seed. To initialize a new development database, run from the project root:

```bash
export JWT_SECRET="${JWT_SECRET:-$SESSION_SECRET}"
cd backend
npm run db:migrate
npm run db:seed
```

Do not put migrations or seeds into server startup. Do not point the test suite at
business data: some imported tests perform a factory reset and delete shared rows.
Use a separate disposable test database/schema for the full suite.
On Replit, point `CHROMIUM_PATH` at `command -v chromium`, run test files
sequentially, and allow 30 seconds per test: several PDF scenarios launch multiple
browsers and exceed Vitest's default five-second limit. The setup verification
passed all 72 tests using an isolated temporary schema and temporary test-only
staff account; both were removed afterward.

## Native mobile app
The workflow serves the customer's Expo web export. To run the native app locally,
use the original Expo flow from `mobile/` after installing its dependencies and set
`EXPO_PUBLIC_API_URL` to the externally reachable API URL. Localhost on a phone
does not refer to this Replit server. Native APK builds use the existing EAS setup.
