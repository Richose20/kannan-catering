# Kannan A to Z Catering on Replit

## Existing stack
- `backend/`: Node.js / TypeScript, Express, Drizzle, PostgreSQL.
- `admin/`: React / Vite staff portal.
- `mobile/`: Expo / React Native customer app, kept in its original structure.
- `preview/build.py` is a legacy export script tied to another machine. It is not the live application.

## Product direction
This is a mobile-only product: keep both customer and staff experiences in the
Expo app. Do not make the separate React admin website the staff experience.
The generated web bundle is only for Replit's phone-sized preview; the deliverable
mobile app and APK come from the Expo/React Native source.

## Run
Use the **Start application** workflow, which runs `bash scripts/start-replit.sh`.
It builds the Expo app for Replit's phone-sized preview, then serves it with the
existing backend on `0.0.0.0:5000`. Customer and staff screens are both routes in
the Expo app; `/portal/` is not part of this mobile workflow. API health is `/health`.

When the database has no staff account, the Expo login screen offers first-run
Super Admin setup. No default account or demo bookings were created. Complete this
setup before sharing the development URL: the first person to complete it becomes
the administrator.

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

## Expo and APK
The app's shared source is in `mobile/`; the Replit preview is its phone-sized Expo
preview, and the existing EAS profile builds the Android APK from the same routes.
Before building a shareable APK, replace the placeholder backend URL in `mobile/eas.json`
with the published HTTPS API URL. A phone cannot reach this workspace through
`localhost` or the Android-emulator-only `10.0.2.2` address.
