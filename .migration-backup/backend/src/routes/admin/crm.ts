import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { eq, and } from 'drizzle-orm';
import { db, pool } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';
import { intParams, body } from '../../lib/validate.js';
import { notifyUser, logAct } from '../../lib/notify.js';
import { phoneSchema } from '../auth.js';

/**
 * Customer management for the admin portal: counts, activity, money (business / paid / due / overdue),
 * full history, and account controls (password reset, login-name change, activate / deactivate, unlock, sign out).
 * Money rules: a booking's value is its approved quotation total; paid = payments not voided;
 * due = value - paid on confirmed/completed bookings; overdue = due on bookings whose event date has already passed.
 */
export const adminCrm = intParams(Router());
adminCrm.use(requireAuth, requireStaff);

const r2 = (n: number) => Math.round(n * 100) / 100;
const MONEY = `
  with bk as (
    select r.user_id, b.id, b.event_date, b.status,
      coalesce(v.grand_total,0)::float as total,
      coalesce((select sum(p.amount) from payments p where p.booking_id=b.id and p.status='received'),0)::float as paid
    from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id
    where b.status in ('confirmed','completed')
  ), m as (
    select user_id, count(*)::int as bookings, sum(total) as business, sum(paid) as paid,
      sum(greatest(total-paid,0)) as due,
      sum(greatest(total-paid,0)) filter (where event_date < current_date) as overdue
    from bk group by user_id
  )`;
const SEEN = `greatest((select max(a.created_at) from activity_logs a where a.user_id=u.id and a.action='login'), (select max(t.created_at) from refresh_tokens t where t.user_id=u.id))`;

/** Headline numbers for the Customers page. */
adminCrm.get('/crm/summary', requirePerm('crm.view'), async (_req, res) => {
  const { rows: [s] } = await pool.query(`${MONEY}
    select count(*)::int as total,
      count(*) filter (where u.active)::int as active_accounts,
      count(*) filter (where not u.active)::int as blocked,
      count(*) filter (where ${SEEN} >= now() - interval '30 days')::int as active_30d,
      count(*) filter (where ${SEEN} >= now() - interval '7 days')::int as active_7d,
      count(*) filter (where date_trunc('month', u.created_at)=date_trunc('month', now()))::int as new_this_month,
      count(*) filter (where coalesce(m.bookings,0)>1)::int as repeat_customers,
      count(*) filter (where coalesce(m.overdue,0)>0)::int as with_overdue,
      coalesce(sum(m.business),0)::float as business, coalesce(sum(m.paid),0)::float as collected,
      coalesce(sum(m.due),0)::float as due, coalesce(sum(m.overdue),0)::float as overdue
    from users u left join m on m.user_id=u.id where u.role='customer'`);
  res.json({ ...s, business: r2(s.business), collected: r2(s.collected), due: r2(s.due), overdue: r2(s.overdue) });
});

/** Searchable, filterable list. status: all | active | blocked | inactive30 | overdue | repeat | new. */
adminCrm.get('/crm/list', requirePerm('crm.view'), async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 40), digits = q.replace(/\D/g, '');
  const status = String(req.query.status ?? 'all');
  const sort = ({ recent: 'u.created_at desc', business: 'business desc', overdue: 'overdue desc', seen: 'last_seen desc nulls last', name: 'u.name asc' } as Record<string, string>)[String(req.query.sort ?? 'recent')] ?? 'u.created_at desc';
  const where: string[] = [`u.role='customer'`]; const args: unknown[] = [];
  if (q) { args.push(`%${q}%`, `%${digits || '@@'}%`); where.push(`(u.name ilike $1 or u.phone like $2 or coalesce(u.username,'') ilike $1 or coalesce(u.email,'') ilike $1)`); }
  if (status === 'active') where.push('u.active'); else if (status === 'blocked') where.push('not u.active');
  else if (status === 'inactive30') where.push(`(${SEEN} is null or ${SEEN} < now() - interval '30 days')`);
  else if (status === 'overdue') where.push('coalesce(m.overdue,0) > 0'); else if (status === 'repeat') where.push('coalesce(m.bookings,0) > 1');
  else if (status === 'new') where.push(`u.created_at >= now() - interval '30 days'`);
  const { rows } = await pool.query(`${MONEY}
    select u.id, u.name, u.phone, u.username, u.email, u.active, u.created_at, ${SEEN} as last_seen, u.locked_until,
      (select count(*)::int from catering_requests r where r.user_id=u.id) as requests,
      coalesce(m.bookings,0)::int as bookings, coalesce(m.business,0)::float as business, coalesce(m.paid,0)::float as paid,
      coalesce(m.due,0)::float as due, coalesce(m.overdue,0)::float as overdue
    from users u left join m on m.user_id=u.id where ${where.join(' and ')} order by ${sort}, u.id desc limit 300`, args);
  res.json(rows.map((x) => ({ ...x, business: r2(x.business), paid: r2(x.paid), due: r2(x.due), overdue: r2(x.overdue) })));
});

/** Everything about one customer. */
adminCrm.get('/crm/:id', requirePerm('crm.view'), async (req, res) => {
  const id = Number(req.params.id);
  const { rows: [u] } = await pool.query(`select u.id, u.name, u.phone, u.username, u.email, u.active, u.created_at, u.locked_until, u.failed_logins, ${SEEN} as last_seen,
      (select count(*)::int from refresh_tokens t where t.user_id=u.id and t.revoked_at is null and t.expires_at > now()) as open_sessions
    from users u where u.id=$1 and u.role='customer'`, [id]);
  if (!u) return res.status(404).json({ error: 'Customer not found' });
  const { rows: bookings } = await pool.query(`select b.id, b.booking_no, b.event_date::text, b.slot, b.status, r.id as request_id, r.request_no, r.function_type, r.guest_count,
      coalesce(v.grand_total,0)::float as total,
      coalesce((select sum(p.amount) from payments p where p.booking_id=b.id and p.status='received'),0)::float as paid
    from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where r.user_id=$1 order by b.event_date desc`, [id]);
  const today = new Date().toISOString().slice(0, 10);
  const ledger = bookings.map((b) => { const live = b.status === 'confirmed' || b.status === 'completed'; const balance = live ? r2(Math.max(0, b.total - b.paid)) : 0;
    return { ...b, total: r2(b.total), paid: r2(b.paid), balance, overdue: live && balance > 0 && b.event_date < today }; });
  const { rows: pays } = await pool.query(`select p.id, p.receipt_no, p.amount::float, p.method, p.paid_on::text, p.status, b.booking_no
    from payments p join bookings b on b.id=p.booking_id join catering_requests r on r.id=b.request_id where r.user_id=$1 order by p.paid_on desc, p.id desc`, [id]);
  const { rows: requests } = await pool.query(`select id, request_no, status, function_type, event_date::text, guest_count, created_at from catering_requests where user_id=$1 order by created_at desc`, [id]);
  const { rows: activity } = await pool.query(`select action, created_at, meta from activity_logs where (user_id=$1 and action in ('login','login.locked','account.password')) or (entity='user' and entity_id=$1::text and action like 'crm.%') order by created_at desc limit 25`, [id]);
  const live = ledger.filter((b) => b.status === 'confirmed' || b.status === 'completed');
  const sum = (k: 'total' | 'paid' | 'balance') => r2(live.reduce((a, b) => a + (b[k] as number), 0));
  res.json({ ...u, requests, bookings: ledger, payments: pays, activity,
    totals: { requests: requests.length, bookings: live.length, business: sum('total'), paid: sum('paid'), due: sum('balance'), overdue: r2(ledger.filter((b) => b.overdue).reduce((a, b) => a + b.balance, 0)) } });
});

// ── Account controls (Super Admin / Admin only) ──
const canControl = (req: any, res: any, next: any) => ['super_admin', 'admin'].includes(req.user?.role) ? next() : res.status(403).json({ error: 'Only an Admin or Super Admin can change customer accounts' });
const customer = async (id: number) => (await db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.id, id), eq(users.role, 'customer'))))[0];
const signOut = (id: number) => pool.query('update refresh_tokens set revoked_at=now() where user_id=$1 and revoked_at is null', [id]);
const tempPassword = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'; return Array.from(crypto.randomBytes(10), (b) => a[b % a.length]).join('') + '#7'; };

/** Set a new password. Leave it blank to generate a temporary one (shown once). Signs the customer out everywhere. */
adminCrm.post('/crm/:id/reset-password', requirePerm('crm.manage'), canControl, body(z.object({ newPassword: z.string().min(8).max(100).optional() })), async (req, res) => {
  const id = Number(req.params.id); if (!(await customer(id))) return res.status(404).json({ error: 'Customer not found' });
  const pw = req.body.newPassword ?? tempPassword();
  await db.update(users).set({ passwordHash: await bcrypt.hash(pw, 12), failedLogins: 0, lockedUntil: null }).where(eq(users.id, id));
  await signOut(id);
  await notifyUser(db, id, 'Password changed', 'Your password was reset by Kannan A to Z Catering. Please sign in with the new password.');
  await logAct(db, req.user!.id, 'crm.reset_password', 'user', id);
  res.json({ ok: true, password: req.body.newPassword ? undefined : pw });
});

/** Change name / e-mail / login mobile number / optional username. Username is an extra way to sign in; send "" to remove it. */
adminCrm.patch('/crm/:id', requirePerm('crm.manage'), canControl, body(z.object({
  name: z.string().trim().min(2).max(80).optional(), email: z.string().trim().toLowerCase().email().max(120).or(z.literal('')).optional(),
  phone: phoneSchema.optional(), username: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9._-]{2,29}$/, 'Username: 3-30 characters, start with a letter, use letters, numbers . _ -').or(z.literal('')).optional(),
}).refine((b) => Object.keys(b).length > 0, { message: 'Nothing to change' })), async (req, res) => {
  const id = Number(req.params.id); if (!(await customer(id))) return res.status(404).json({ error: 'Customer not found' });
  const set: Record<string, unknown> = {}; const b = req.body;
  if (b.name !== undefined) set.name = b.name; if (b.email !== undefined) set.email = b.email || null; if (b.phone !== undefined) set.phone = b.phone; if (b.username !== undefined) set.username = b.username || null;
  try { await db.update(users).set(set).where(eq(users.id, id)); } catch { return res.status(409).json({ error: 'That mobile number or username is already in use' }); }
  if (b.phone !== undefined || b.username !== undefined) await signOut(id);   // login name changed: old sessions end
  await logAct(db, req.user!.id, 'crm.update', 'user', id, { fields: Object.keys(set) });
  res.json({ ok: true });
});

/** Block or re-activate an account. A blocked customer cannot sign in and is signed out. */
adminCrm.post('/crm/:id/active', requirePerm('crm.manage'), canControl, body(z.object({ active: z.boolean() })), async (req, res) => {
  const id = Number(req.params.id); if (!(await customer(id))) return res.status(404).json({ error: 'Customer not found' });
  await db.update(users).set({ active: req.body.active }).where(eq(users.id, id));
  if (!req.body.active) await signOut(id);
  await logAct(db, req.user!.id, req.body.active ? 'crm.activate' : 'crm.deactivate', 'user', id);
  res.json({ ok: true, active: req.body.active });
});

/** Clear a login lock (after too many wrong passwords) and/or sign the customer out of every device. */
adminCrm.post('/crm/:id/unlock', requirePerm('crm.manage'), canControl, async (req, res) => {
  const id = Number(req.params.id); if (!(await customer(id))) return res.status(404).json({ error: 'Customer not found' });
  await db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, id)); await logAct(db, req.user!.id, 'crm.unlock', 'user', id); res.json({ ok: true });
});
adminCrm.post('/crm/:id/sign-out', requirePerm('crm.manage'), canControl, async (req, res) => {
  const id = Number(req.params.id); if (!(await customer(id))) return res.status(404).json({ error: 'Customer not found' });
  await signOut(id); await logAct(db, req.user!.id, 'crm.sign_out', 'user', id); res.json({ ok: true });
});
