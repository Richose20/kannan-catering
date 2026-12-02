import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { authRouter } from './routes/auth.js';
import { menuRouter } from './routes/menu.js';
import { requestsRouter, notificationsRouter } from './routes/requests.js';
import { adminCore } from './routes/admin/core.js';
import { adminCrm } from './routes/admin/crm.js';
import { adminMenu } from './routes/admin/menu.js';
import { adminQuotes } from './routes/admin/quotes.js';
import { adminOps } from './routes/admin/ops.js';
import { adminFinance } from './routes/admin/finance.js';
import { linkRouter, dlRouter } from './routes/download.js';
import { adminReports } from './routes/admin/reports.js';
import { adminBi } from './routes/admin/bi.js';
import { adminSystem } from './routes/admin/system.js';
import { adminInvoices } from './routes/admin/invoices.js';
import { UPLOAD_DIR } from './lib/upload.js';
import path from 'node:path';
import fs from 'node:fs';
import { config } from './config.js';
import { errorHandler } from './lib/validate.js';

export const app = express();
app.set('trust proxy', 1);
const replitPreview = config.nodeEnv === 'development' && !!process.env.REPLIT_DEV_DOMAIN;
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
  imgSrc: ["'self'", 'data:', 'blob:'], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: replitPreview ? ["'self'", 'https://replit.com', 'https://*.replit.com', 'https://*.replit.dev'] : ["'none'"], baseUri: ["'self'"], formAction: ["'self'"] } }, frameguard: replitPreview ? false : { action: 'sameorigin' }, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const origins = config.corsOrigins;
if (config.nodeEnv === 'production' && !origins.length) throw new Error('Set CORS_ORIGINS (comma-separated https origins) in production');
app.disable('x-powered-by');
app.use(cors(origins.length ? { origin: (o, cb) => cb(null, !o || origins.includes(o)), credentials: false, maxAge: 600 } : {}));
app.use(express.json({ limit: '200kb' }));
app.get(['/health', '/api/health'], (_req, res) => res.json({ ok: true }));
app.get('/api/healthz', (_req, res) => res.json({ status: 'ok' }));
const CUSTOMER_DIST = process.env.CUSTOMER_DIST ? path.resolve(process.env.CUSTOMER_DIST) : '';
const CUSTOMER_INDEX = CUSTOMER_DIST && path.join(CUSTOMER_DIST, 'index.html');
if (CUSTOMER_INDEX && fs.existsSync(CUSTOMER_INDEX)) {
  // Serve Expo Router pages on browser navigations before APIs claim routes such as /menu.
  app.use((req, res, next) => {
    const reserved = /^\/(?:api|health|portal|auth|admin|downloads|uploads|notifications|dl)(?:\/|$)/;
    if (req.method === 'GET' && req.get('sec-fetch-dest') === 'document' && !reserved.test(req.path)) {
      return res.sendFile(CUSTOMER_INDEX);
    }
    next();
  });
  app.use(express.static(CUSTOMER_DIST, { index: false, maxAge: '1h', dotfiles: 'deny' }));
}
// Keep the API on its existing paths for native clients and provide an /api namespace
// for web clients whose Expo Router pages share paths such as /menu and /requests.
app.use((req, _res, next) => {
  if (req.url === '/api') req.url = '/';
  else if (req.url.startsWith('/api/')) req.url = req.url.slice(4);
  next();
});
app.use('/auth', rateLimit({ windowMs: 15 * 60_000, limit: process.env.NODE_ENV === 'test' ? 10_000 : 60, standardHeaders: true, legacyHeaders: false }), authRouter);
const apiLimit = rateLimit({ windowMs: 60_000, limit: process.env.NODE_ENV === 'test' ? 100_000 : 300, standardHeaders: true, legacyHeaders: false });
const pdfLimit = rateLimit({ windowMs: 60_000, limit: process.env.NODE_ENV === 'test' ? 100_000 : 20, standardHeaders: true, legacyHeaders: false });
app.use(['/menu', '/requests', '/notifications', '/admin'], apiLimit);
app.use(['/admin/quotations/:id/pdf', '/admin/payments/:id/receipt', '/admin/reports', '/requests/:id/quotation/pdf'], pdfLimit);
app.use('/requests', linkRouter);
app.use('/dl', pdfLimit, dlRouter);
app.use('/menu', menuRouter);
app.use('/requests', requestsRouter);
app.use('/notifications', notificationsRouter);
app.use('/uploads', (_q, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); res.set('Cross-Origin-Resource-Policy', 'cross-origin'); next(); }, express.static(UPLOAD_DIR, { index: false, dotfiles: 'deny' }));
app.use('/admin/menu', adminMenu);
app.use('/admin', adminQuotes);
app.use('/admin', adminBi);
app.use('/admin', adminSystem);
app.use('/admin', adminInvoices);
app.use('/admin', adminCore);
app.use('/admin', adminCrm);
app.use('/admin', adminOps);
app.use('/admin', adminFinance);
app.use('/admin', adminReports);

// ── Optional hosting of the admin portal + APK download from the same service (single-origin production deploy) ──
const ADMIN_DIST = process.env.ADMIN_DIST ? path.resolve(process.env.ADMIN_DIST) : '';
const DOWNLOADS = process.env.DOWNLOADS_DIR ? path.resolve(process.env.DOWNLOADS_DIR) : '';
if (DOWNLOADS && fs.existsSync(DOWNLOADS)) app.use('/downloads', express.static(DOWNLOADS, { index: false, dotfiles: 'deny', setHeaders: (res, f) => { if (f.endsWith('.apk')) res.set('Content-Type', 'application/vnd.android.package-archive'); } }));
if (ADMIN_DIST && fs.existsSync(path.join(ADMIN_DIST, 'index.html'))) {
  app.use('/portal', express.static(ADMIN_DIST, { index: false, maxAge: '1h' }));
  app.get(/^\/portal(\/.*)?$/, (_q, res) => res.sendFile(path.join(ADMIN_DIST, 'index.html')));
} else if (CUSTOMER_INDEX && fs.existsSync(CUSTOMER_INDEX)) {
  // Keep old staff-portal bookmarks on the Expo sign-in flow instead of a separate web login.
  app.get(/^\/portal(\/.*)?$/, (_q, res) => res.redirect('/'));
}
app.get('/', (_q, res) => {
  // Preview proxies may omit Sec-Fetch-Dest on the initial request, so serve Expo here too.
  if (CUSTOMER_INDEX && fs.existsSync(CUSTOMER_INDEX)) return res.sendFile(CUSTOMER_INDEX);
  const apk = DOWNLOADS && fs.existsSync(DOWNLOADS) ? fs.readdirSync(DOWNLOADS).find((f) => f.endsWith('.apk')) : undefined;
  res.type('html').send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kannan A to Z Catering</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fff8e1;font-family:system-ui,sans-serif;color:#2b1b12}main{max-width:420px;padding:28px;text-align:center}a.b{display:block;margin:12px 0;padding:14px;border-radius:14px;text-decoration:none;font-weight:600}a.p{background:#145a32;color:#fff}a.s{background:#fff;color:#145a32;border:1px solid #d9c9a0}</style>
<main><h1>Kannan A to Z Catering</h1><p>Wedding feasts, crafted with tradition.</p>${apk ? `<a class="b p" href="/downloads/${encodeURIComponent(apk)}">Download the Android app</a>` : ''}<a class="b s" href="/portal/">Staff portal</a></main>`);
});
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);
