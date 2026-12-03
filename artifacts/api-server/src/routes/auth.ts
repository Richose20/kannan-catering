import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { and, eq, isNull, gt, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { users, refreshTokens, activityLogs } from '../db/schema.js';
import { body } from '../lib/validate.js';
import { signAccess, newRefreshToken, hashToken, requireAuth } from '../lib/auth.js';
import { config } from '../config.js';
import { pool } from '../db/client.js';
import { clearFlag } from '../lib/flags.js';

export const phoneSchema = z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');
const pub = (u: typeof users.$inferSelect) => ({ id: u.id, name: u.name, phone: u.phone, username: u.username, email: u.email, role: u.role });

async function issue(u: typeof users.$inferSelect) {
  const refresh = newRefreshToken();
  await db.insert(refreshTokens).values({ userId: u.id, tokenHash: hashToken(refresh), expiresAt: new Date(Date.now() + config.refreshDays * 864e5) });
  return { user: pub(u), accessToken: signAccess({ id: u.id, role: u.role }), refreshToken: refresh };
}
export const authRouter = Router();

authRouter.post('/register', body(z.object({
  name: z.string().trim().min(2).max(80), phone: phoneSchema,
  email: z.string().trim().email().optional().or(z.literal('').transform(() => undefined)),
  password: z.string().min(8).max(100),
})), async (req, res) => {
  const { name, phone, email, password } = req.body;
  const [ex] = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone));
  if (ex) return res.status(409).json({ error: 'An account with this mobile number already exists' });
  const [u] = await db.insert(users).values({ name, phone, email, passwordHash: await bcrypt.hash(password, 12) }).returning();
  await db.insert(activityLogs).values({ userId: u.id, action: 'register', entity: 'user', entityId: String(u.id) });
  res.status(201).json(await issue(u));
});

/* First-run setup: only possible while no staff/admin account exists (fresh install or after a factory reset). */
authRouter.get('/setup-status', async (_req, res) => {
  const n = (await pool.query(`select count(*)::int n from users where role<>'customer'`)).rows[0].n;
  res.json({ needsSetup: n === 0 });
});
authRouter.post('/setup', body(z.object({
  name: z.string().trim().min(2).max(80), phone: phoneSchema,
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,30}$/, 'Username: 3-30 letters, numbers, dot, dash or underscore'),
  password: z.string().min(10, 'Use at least 10 characters').max(100),
})), async (req, res) => {
  const { name, phone, username, password } = req.body;
  const client = await pool.connect(); let id = 0;
  try {
    await client.query('begin'); await client.query('select pg_advisory_xact_lock(9400101)');   // race-safe: only one setup can win
    if ((await client.query(`select count(*)::int n from users where role<>'customer'`)).rows[0].n > 0) { await client.query('rollback'); return res.status(409).json({ error: 'Setup is already complete. Please sign in.' }); }
    const clash = (await client.query('select 1 from users where phone=$1 or username=$2', [phone, username])).rowCount;
    if (clash) { await client.query('rollback'); return res.status(409).json({ error: 'That mobile number or username is already in use' }); }
    id = (await client.query(`insert into users (name, phone, username, password_hash, role) values ($1,$2,$3,$4,'super_admin') returning id`, [name, phone, username, await bcrypt.hash(password, 12)])).rows[0].id;
    await client.query('commit');
  } catch (e) { await client.query('rollback').catch(() => {}); throw e; } finally { client.release(); }
  await clearFlag('factory_reset');
  const [u] = await db.select().from(users).where(eq(users.id, id));
  await db.insert(activityLogs).values({ userId: id, action: 'setup', entity: 'user', entityId: String(id) });
  res.status(201).json(await issue(u));
});

const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 12);
const MAX_FAILS = 5, LOCK_MIN = 15;
authRouter.post('/login', body(z.object({ phone: z.string().trim().min(1).max(60), password: z.string().min(1).max(100) })), async (req, res) => {
  const idf = String(req.body.phone).trim();
  const [u] = await db.select().from(users).where(or(eq(users.phone, idf), eq(users.username, idf.toLowerCase())));
  const bad = () => res.status(401).json({ error: 'Incorrect mobile number or password' });
  if (!u) { await bcrypt.compare(req.body.password, DUMMY_HASH); return bad(); }   // equalise timing
  if (u.lockedUntil && u.lockedUntil > new Date()) return res.status(429).json({ error: 'Too many failed attempts. Try again in a few minutes.' });
  if (!u.active || !(await bcrypt.compare(req.body.password, u.passwordHash))) {
    const fails = u.failedLogins + 1;
    await db.update(users).set(fails >= MAX_FAILS ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MIN * 60_000) } : { failedLogins: fails }).where(eq(users.id, u.id));
    if (fails >= MAX_FAILS) await db.insert(activityLogs).values({ userId: u.id, action: 'login.locked', entity: 'user', entityId: String(u.id) });
    return bad();
  }
  if (u.failedLogins || u.lockedUntil) await db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, u.id));
  await db.insert(activityLogs).values({ userId: u.id, action: 'login', entity: 'user', entityId: String(u.id) });
  res.json(await issue(u));
});

// Rotating refresh tokens: the old one is revoked on every use.
authRouter.post('/refresh', body(z.object({ refreshToken: z.string().min(10) })), async (req, res) => {
  const h = hashToken(req.body.refreshToken);
  const [t] = await db.select().from(refreshTokens).where(and(eq(refreshTokens.tokenHash, h), isNull(refreshTokens.revokedAt), gt(refreshTokens.expiresAt, new Date())));
  if (!t) return res.status(401).json({ error: 'Session expired. Please log in again.' });
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.id, t.id));
  const [u] = await db.select().from(users).where(eq(users.id, t.userId));
  if (!u?.active) return res.status(401).json({ error: 'Account disabled' });
  res.json(await issue(u));
});

authRouter.post('/logout', body(z.object({ refreshToken: z.string() })), async (req, res) => {
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.tokenHash, hashToken(req.body.refreshToken)));
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const [u] = await db.select().from(users).where(eq(users.id, req.user!.id));
  u ? res.json(pub(u)) : res.status(404).json({ error: 'Not found' });
});

authRouter.patch('/me', requireAuth, body(z.object({
  name: z.string().trim().min(2).max(80).optional(), email: z.string().trim().email().nullable().optional(), pushToken: z.string().nullable().optional(),
})), async (req, res) => {
  const [u] = await db.update(users).set(req.body).where(eq(users.id, req.user!.id)).returning();
  res.json(pub(u));
});

// Change own username (staff) and/or password. Requires the current password; signs out other sessions.
const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9._-]{2,29}$/, 'Username: 3–30 characters, start with a letter, use letters, numbers . _ -');
authRouter.patch('/account', requireAuth, body(z.object({ currentPassword: z.string().min(1).max(100), newPassword: z.string().min(8).max(100).optional(), username: usernameSchema.optional() })
  .refine((b) => b.newPassword || b.username, { message: 'Nothing to change' })), async (req, res) => {
  const [u] = await db.select().from(users).where(eq(users.id, req.user!.id)); if (!u) return res.status(404).json({ error: 'Not found' });
  if (!(await bcrypt.compare(req.body.currentPassword, u.passwordHash))) return res.status(403).json({ error: 'Current password is incorrect' });
  const staff = u.role !== 'customer';
  if (req.body.newPassword) {
    if (staff && req.body.newPassword.length < 10) return res.status(400).json({ error: 'Validation failed', details: { newPassword: ['Staff passwords must be at least 10 characters'] } });
    if (req.body.newPassword === req.body.currentPassword) return res.status(400).json({ error: 'Validation failed', details: { newPassword: ['Choose a different password'] } });
  }
  if (req.body.username && !staff) return res.status(403).json({ error: 'Usernames are for staff accounts' });
  const set: any = {};
  if (req.body.newPassword) set.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  if (req.body.username) set.username = req.body.username;
  try { await db.update(users).set(set).where(eq(users.id, u.id)); } catch { return res.status(409).json({ error: 'That username is already taken' }); }
  if (req.body.newPassword) await db.update(refreshTokens).set({ revokedAt: new Date() }).where(and(eq(refreshTokens.userId, u.id), isNull(refreshTokens.revokedAt)));
  await db.insert(activityLogs).values({ userId: u.id, action: req.body.newPassword ? 'account.password' : 'account.username', entity: 'user', entityId: String(u.id) });
  const [fresh] = await db.select().from(users).where(eq(users.id, u.id));
  res.json(await issue(fresh));
});
