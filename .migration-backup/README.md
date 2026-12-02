# Kannan A to Z Catering
## Run locally
```
# Postgres: create DB `kannan_catering`, then
cd backend && cp .env.example .env   # fill values
npm i && npm run db:migrate && npm run db:seed && npm run dev      # API :4000
npm test                                                           # 11 integration tests
cd ../mobile && npm i && EXPO_PUBLIC_API_URL=http://<host>:4000 npx expo start   # press a / w
```
Android emulator reaches the host API at http://10.0.2.2:4000 (default in app.json).

## Phase 2 — Admin portal & booking engine

- **Admin web portal**: `admin/` (React + Vite). `cd admin && npm install && npm run build`; set `VITE_API_URL`. Log in with a staff account (the first Super Admin is created from `BOOTSTRAP_ADMIN_*` in `backend/.env` by `npm run seed`).
- **API** (all under `/admin`, role-checked by `src/lib/rbac.ts`): dashboard, requests, menu CRUD + image upload, quotations (versioned, PDF), bookings, calendar, availability, Tamil calendar, slot/blocked-date settings, CRM, staff.
- **Booking rule**: only Admin / Super Admin / Booking Manager can confirm, only for an approved quotation; confirmation takes a per-date advisory lock and checks slot capacity and blocked dates, so double booking is impossible.
- **Quotation PDF** is rendered by Chromium (set `CHROMIUM_PATH`); business phone/email/address/FSSAI are printed only when `BUSINESS_*` env vars are set.
- Tests: `cd backend && npm test` (31 tests).


## Production & Android APK
- Deploy (single URL for API + admin + APK download): `docs/DEPLOYMENT.md`
- Build `Kannan-Catering-v1.0.0.apk`: `docs/BUILD_APK.md`
- Admin portal lives at `/portal/` of your deployed URL; the dev login is `admin` / `ChangeMe#2026` (change it before real use).

## Admin business intelligence
- Dashboard, calendar day view, Reports and Profit & Loss are computed from the database (`backend/src/routes/admin/bi.ts`; definitions are returned by the API and shown under the dashboard).
- Expense categories: rice, vegetables, grocery, oil, meat, seafood, staff wages, transport, fuel, cooking, equipment rental, other. An expense linked to a booking is a direct event cost; an unlinked one is an operating expense.
- Migration `0005` adds the new categories, `expenses.payment_method`, `expenses.receipt_url` and `bookings.estimated_cost`. No unique-date constraint exists, so any number of events can share a date.
- Optional dev-only sample data: `cd backend && npm run db:demo` (refuses to run in production).

### Testing customer ⇄ admin together
The hosted preview has a **🔗 Test both portals** button: the customer app and admin portal side by side on one shared sample database. Create a request in the customer app and watch it appear in the admin portal (with the welcome message on sign-in). In the real system both talk to the same backend, so this happens automatically.
