# Security notes

- **Passwords**: bcrypt (cost 12). 8+ characters for customers; 10+ for staff accounts created by the Super Admin.
- **Sessions**: 15-minute access tokens; refresh tokens are random, stored hashed, and rotated on every use. Logout revokes them.
- **Brute force**: 5 wrong passwords lock the account for 15 minutes; Nginx limits `/auth/login` to 10 requests/min per IP; the API rate-limits all routes (300/min) and PDF/report routes (20/min); login timing is equalised for unknown numbers.
- **Authorisation**: every `/admin` route checks a named permission (`src/lib/rbac.ts`). Customers can only read their own requests, quotations, payments and receipts (ownership checked in the query). Internal notes and draft quotations are never returned to customers.
- **Money integrity**: payments are never deleted, only voided with a reason; overpayment is rejected under a per-booking lock; booking confirmation takes a per-date lock so a slot can't be double booked; sent quotation versions are immutable.
- **Input**: every body is validated with zod; SQL is parameterised (Drizzle / bound parameters); uploads are limited to 3 MB, checked by file signature (JPEG/PNG/WebP only) and stored under random names, served with `nosniff`.
- **Exports**: CSV/XLSX cells that start with `= + - @` are neutralised against spreadsheet formula injection.
- **Transport/headers**: HTTPS and HSTS via Nginx; Helmet on the API; CORS is an allow-list (the API will not start in production without `CORS_ORIGINS`).
- **Audit trail**: logins, lockouts, quotation actions, bookings, payments, voids, expenses, report exports and staff changes are written to `activity_logs`.
- **Secrets**: `.env` is git-ignored. Rotate `JWT_SECRET` (this signs everyone out) and the bootstrap admin password before go-live.

## Known limits (be aware)
- Access tokens in the admin portal live in memory + `sessionStorage`; a cross-site-scripting bug would expose them. The portal renders no user HTML, but keep dependencies updated (`npm audit`).
- E-mail is sent only when SMTP is configured; push only from real Android builds with FCM credentials.
