# Kannan A to Z Catering

## Product direction
This is a mobile-only product. Both customer and staff experiences belong in
the existing Expo app. The imported React admin website is legacy source, not
the primary staff experience. Keep the native mobile Preview and Expo Go QR;
a browser export is not a replacement.

The original Git upload is the visual and functional reference for **both**
admin and customer panels. The user wants the same panels they uploaded, not
redesigned or simplified replacements. Port the original admin interface to
native Expo without replacing its dashboard, screens, or actions with generic
staff-tool lists. Keep customer screens that already match the upload unchanged.

## Workspace
- `artifacts/kannan-mobile/`: original Expo Router app, including `app/`,
  `src/`, assets, fonts, identifiers, and existing EAS APK profiles.
- `artifacts/api-server/`: existing Express backend and all its routers,
  assets, migrations, and tests, adapted to the workspace database pool.
- `lib/db/src/schema/kannan.ts`: original Drizzle schema.
- `lib/api-spec/`: public API contracts; generated workspace clients remain
  available. The app retains its original authenticated client and refresh flow.
- `.migration-backup/`: original imported sources, including the legacy admin.

## Running
Use managed workflows:
- `artifacts/kannan-mobile: expo`
- `artifacts/api-server: API Server`

The mobile workflow supplies the current public API domain. Native and browser
clients use `/api`; original unprefixed API paths remain available for existing
APK clients and signed PDF links. No manual tunnel or fixed public port is needed.
The API keeps `/health` and also exposes `/api/health` and `/api/healthz`.
The API startup discovers Chromium for PDF generation.

## Data and sessions
Keep the existing database, schema, roles, and tokens. Do not push the schema,
reset, reseed, or run migrations automatically. A dedicated `JWT_SECRET` takes
precedence; otherwise the existing `SESSION_SECRET` preserves the old launcher's
signing behavior. Never print either secret.

Some imported backend tests perform factory resets and delete shared rows.
Never run them against business data. Use an isolated disposable database/schema
for the full suite. First-run admin setup is only available if no staff exists;
do not create default accounts or demo bookings.

## Native identity and release safety
Keep `com.richose.kannancatering`, the `kannancatering` scheme, original branding,
fonts, and the user-approved SDK 57 native package versions. The generated
scaffold SDK is not an authorization to upgrade the imported product again.

Static `app.json` is required. The local release API config plugin and EAS
post-install check replace the old dynamic config's guard: release builds must
receive a real deployed HTTPS `EXPO_PUBLIC_API_URL`. The existing EAS profiles
still contain placeholders and intentionally fail until configured. Do not use
the temporary development URL as a production URL.

## Verification
- `node scripts/check-kannan-migration.mjs`: source, identity, assets, session,
  and native package parity without writing to the database.
- `pnpm --filter @workspace/api-spec run codegen`: regenerate shared helpers.
- Runtime checks use the public API domain and the dedicated Expo domain.
- Physical-device behavior requires actual Expo Go testing; successful bundles
  alone are not evidence of a physical-phone test.
