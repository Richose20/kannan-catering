import 'dotenv/config';
const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`Missing env ${k}`); return v; };
export const config = {
  databaseUrl: need('DATABASE_URL'),
  jwtSecret: process.env.JWT_SECRET || need('SESSION_SECRET'),
  port: Number(process.env.PORT ?? 4000),
  accessTtl: '15m',
  refreshDays: 30,
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 4000}`,
  chromiumPath: process.env.CHROMIUM_PATH,
  business: { name: 'Kannan A to Z Catering', phone: process.env.BUSINESS_PHONE ?? '', email: process.env.BUSINESS_EMAIL ?? '', address: process.env.BUSINESS_ADDRESS ?? '', fssai: process.env.BUSINESS_FSSAI ?? '' },
  smtp: { host: process.env.SMTP_HOST ?? '', port: Number(process.env.SMTP_PORT ?? 587), user: process.env.SMTP_USER ?? '', pass: process.env.SMTP_PASS ?? '', from: process.env.SMTP_FROM ?? '' },
  corsOrigins: [...new Set([...(process.env.CORS_ORIGINS ?? '').split(','), process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL).origin : ''].map((s) => s.trim()).filter(Boolean))],
  nodeEnv: process.env.NODE_ENV ?? 'development',
};
if (config.nodeEnv === 'production' && config.jwtSecret.length < 32) throw new Error('JWT_SECRET too short');
