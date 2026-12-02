# Deployment — one service, one URL

A single Docker service serves everything from one HTTPS domain:

| Path | What |
|---|---|
| `/` | Landing page with the **Download APK** button |
| `/portal/` | Admin portal (staff sign in with username + password) |
| `/api/...` and `/menu`, `/auth`, … | REST API used by the Android app and the portal |
| `/downloads/` | The APK file |
| `/health` | Health check |

Customers use the Android app (they self-register in it). Staff use `/portal/`.

## Option 1 — Render.com (easiest, managed Postgres)
1. Push the repo to GitHub.
2. Render → New → **Blueprint** → pick the repo (uses `render.yaml`).
3. When prompted set `BOOTSTRAP_ADMIN_PASSWORD` (choose a strong one) and the `BUSINESS_*` details.
4. After the first deploy copy the service URL (e.g. `https://kannan-catering.onrender.com`) into the `PUBLIC_URL` variable and redeploy.
5. Check `https://<url>/health` → `{"ok":true}`, then open `https://<url>/portal/` and sign in with username `admin` and your password.
   Change the username/password in **Settings → My account**.

The Dockerfile runs migrations and seeds the menu on every start (`docker-entrypoint.sh`), idempotently.

## Option 2 — Any VPS with Docker
```bash
cp .env.production.example .env      # fill DATABASE password, JWT_SECRET (openssl rand -hex 48), PUBLIC_URL, BOOTSTRAP_ADMIN_*, BUSINESS_*
docker compose up -d --build
```
Put Caddy/Nginx/Cloudflare in front for HTTPS (the APK requires `https://`). `deploy/nginx.conf` is a reverse-proxy example.
The older non-Docker layout (PM2 + two sub-domains) is kept in `DEPLOYMENT-VPS.md`.

## Hosting the APK
Build it (see BUILD_APK.md), then put `Kannan-Catering-v1.0.0.apk` in `downloads/` (mounted as `DOWNLOADS_DIR`).
On Render attach a persistent disk at `/app/downloads`, or commit the APK to `downloads/` before deploying.
The landing page links to the first `.apk` it finds.

## Environment variables
See `.env.production.example`. Required in production: `DATABASE_URL`, `JWT_SECRET` (≥32 chars), `PUBLIC_URL`, `BOOTSTRAP_ADMIN_PASSWORD`.
Optional: `SMTP_*` (e-mail), `CHROMIUM_PATH` (PDF rendering; included in the image).

## Database migrations
SQL migrations live in `backend/drizzle`. Apply manually with `npm run db:migrate` in `backend/`.

## Backups
`deploy/backup.sh` / `deploy/restore.sh` (pg_dump based). On Render use the managed database's backups.

## Sending quotations (WhatsApp, e-mail, PDF link)
Once a quotation is sent, the request page in the admin portal shows **Send the PDF**: WhatsApp (opens a ready message with a 7-day PDF link), SMS, copy link, and **E-mail PDF** (PDF attached).
E-mail needs `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` on the server (see `.env.production.example`); without them it says so and the other options still work.
The customer is also notified in the app (and by push once Firebase is set up) and can download or share the same PDF from the request screen. Links are signed and expire (7 days for admin links, 24 hours for customer links).
Both apps refresh by themselves: the admin lists every 20–30 seconds, the phone app every 12–20 seconds and whenever it returns to the foreground.

## Factory reset & first-run setup

- **Settings → Factory reset** (Super Admin only) erases all customer accounts, admin/staff accounts, requests, quotations, bookings, payments, expenses, notifications and logs. The menu, packages and time-slot settings are kept. It needs the typed phrase `FACTORY RESET` **and** your password; use "Download backup first" beforehand — it cannot be undone.
- After a reset (and on any fresh install with no admin) the portal sign-in page shows **Set up your admin account**. `POST /auth/setup` only works while no staff account exists. A reset also stops `BOOTSTRAP_ADMIN_*` from re-creating the old admin on the next restart.
- Signed-in admin sessions end immediately after a reset (staff tokens are checked against the user table).

## Welcome message & live sync

After signing in, the admin portal shows a one-time welcome card (new requests since the last visit, pending requests, approved quotations to confirm, new bookings, today's events) from `GET /admin/bi/welcome`. Customer-app changes appear in the portal within seconds (polling + refetch on focus).

## Business profile, invoices and completion

- **Settings → Business profile** holds the text printed in the header of every quotation, invoice and payment receipt (name, tagline, address, phone, WhatsApp, e-mail, GSTIN, FSSAI, bank/UPI, invoice notes). The Kannan A to Z logo is always printed (original artwork).
- **Marking an event completed** (Bookings → Complete, or Workspace → Mark event completed) notifies the customer ("Your invoice is ready", with the PDF attached to the e-mail when SMTP is set) and opens the invoice sender: WhatsApp, e-mail with PDF, SMS, copy link, or view the PDF. Completed bookings keep an **Invoice** button. Customers get the same invoice in the app (Bookings → Invoice).
- Confirm/cancel/delete prompts now use in-app dialogs instead of browser pop-ups (these are blocked in embedded browsers).
