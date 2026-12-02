# Kannan A to Z Catering — Deployment Guide

Target: one Ubuntu 22.04/24.04 server (2 GB RAM is enough), a domain with two sub-domains
(`api.example.com`, `admin.example.com`), PostgreSQL 16, Node 20+, Nginx, PM2.

## 1. Server prerequisites
```bash
sudo apt update && sudo apt install -y nginx postgresql-16 certbot python3-certbot-nginx chromium rsync
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm i -g pm2
```
`chromium` is needed to render quotation, receipt and report PDFs (Tamil needs real text shaping). Find its path with `which chromium`.

## 2. Database
```bash
sudo -u postgres psql -c "CREATE USER kannan WITH PASSWORD '<strong-password>';"
sudo -u postgres psql -c "CREATE DATABASE kannan_catering OWNER kannan;"
```

## 3. API
```bash
sudo mkdir -p /srv/kannan /var/log/kannan && sudo chown $USER /srv/kannan /var/log/kannan
cd /srv/kannan && git clone <your-repo> . && cd backend
cp .env.example .env && nano .env      # fill every value (see below)
npm ci && npm run build
npm run db:migrate && npm run db:seed  # seeds menu, slots and the first Super Admin
mkdir -p uploads
pm2 start ../deploy/ecosystem.config.cjs --env production && pm2 save && pm2 startup
```
Required `.env` values: `DATABASE_URL`, `JWT_SECRET` (≥ 32 random chars: `openssl rand -hex 48`), `PUBLIC_URL` (https API URL),
`CORS_ORIGINS` (the admin https origin), `CHROMIUM_PATH`, `BOOTSTRAP_ADMIN_PHONE/PASSWORD` (first Super Admin — change the password after first login, then remove these two lines),
and the `BUSINESS_*` details printed on quotations/receipts (phone, e-mail, address, FSSAI). The API refuses to start in production without a strong `JWT_SECRET` and `CORS_ORIGINS`.
Optional: `SMTP_*` for e-mail notifications (without it, e-mails are queued in `email_outbox` and not sent).

## 4. Admin portal
```bash
cd /srv/kannan/admin && npm ci && VITE_API_URL=https://api.example.com npm run build   # outputs admin/dist
```

## 5. Nginx + HTTPS
```bash
sudo cp /srv/kannan/deploy/nginx.conf /etc/nginx/sites-available/kannan   # replace example.com
sudo ln -s /etc/nginx/sites-available/kannan /etc/nginx/sites-enabled/ && sudo nginx -t
sudo certbot --nginx -d api.example.com -d admin.example.com && sudo systemctl reload nginx
```

## 6. Backups (nightly) and restore
```bash
chmod +x /srv/kannan/deploy/*.sh
( crontab -l 2>/dev/null; echo "30 2 * * * /srv/kannan/deploy/backup.sh >> /var/log/kannan-backup.log 2>&1" ) | crontab -
```
Keeps 14 days of database dumps + uploaded images in `/var/backups/kannan`; set `OFFSITE_RSYNC=user@host:/path` for an off-site copy.
Restore: `deploy/restore.sh /var/backups/kannan/db-<stamp>.dump` (asks for confirmation; replaces all data). **Test a restore on a spare database before you rely on it.**

## 7. Android app (APK for testing, AAB for Play Store)
Requires a free Expo account. Set your API URL in `mobile/eas.json` (both profiles), then:
```bash
cd mobile && npm ci
npx eas-cli@latest login
npx eas-cli@latest init                              # creates the EAS project id (needed for push notifications)
npx eas-cli@latest build -p android --profile preview      # installable .apk
npx eas-cli@latest build -p android --profile production   # .aab for Google Play
```
Push notifications need a development/production build (they do not work in Expo Go) and FCM credentials: run `npx eas-cli credentials` and follow the Android push (FCM v1) prompts.
Package id: `com.kannanatoz.catering`. The app icon is the original logo placed on a plain background without recolouring or stretching.

## 8. Updating
```bash
cd /srv/kannan && git pull && cd backend && npm ci && npm run build && npm run db:migrate && pm2 reload kannan-api
cd ../admin && npm ci && VITE_API_URL=https://api.example.com npm run build
```

## 9. Health checks
`GET https://api.example.com/health` → `{"ok":true}`. Logs: `pm2 logs kannan-api`, `/var/log/kannan/`.
