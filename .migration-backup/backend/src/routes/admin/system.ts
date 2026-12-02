import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { pool } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { body } from '../../lib/validate.js';
import { requireAuth, requireRole } from '../../lib/auth.js';
import { setFlag } from '../../lib/flags.js';

export const RESET_PHRASE = 'FACTORY RESET';
/* Everything people created: customers, staff/admins, requests, quotations, bookings, payments, expenses, notifications, logs, tokens.
   Kept: the menu catalogue (categories, dishes, packages) and the time-slot settings, so the business can start again straight away. */
export const WIPE_TABLES = ['email_outbox', 'push_tokens', 'event_tasks', 'expenses', 'payments', 'feedback', 'customer_notes', 'blocked_dates', 'bookings', 'quotation_versions', 'quotations',
  'request_status_history', 'request_items', 'notifications', 'catering_requests', 'request_counters', 'counters', 'activity_logs', 'refresh_tokens', 'users'];
export const adminSystem = Router();

adminSystem.get('/system/summary', requireAuth, requireRole('super_admin'), async (_req, res) => {
  const c = async (t: string, w = '') => (await pool.query(`select count(*)::int n from ${t} ${w}`)).rows[0].n;
  res.json({ customers: await c('users', `where role='customer'`), staff: await c('users', `where role<>'customer'`), requests: await c('catering_requests'), bookings: await c('bookings'), payments: await c('payments'), expenses: await c('expenses'), dishes: await c('dishes'), phrase: RESET_PHRASE });
});

adminSystem.post('/system/factory-reset', requireAuth, requireRole('super_admin'), body(z.object({ confirm: z.string(), password: z.string().min(1).max(100) })), async (req, res) => {
  if (req.body.confirm !== RESET_PHRASE) return res.status(400).json({ error: `Type ${RESET_PHRASE} exactly to confirm` });
  const [me] = await db.select().from(users).where(eq(users.id, req.user!.id));
  if (!me || !(await bcrypt.compare(req.body.password, me.passwordHash))) return res.status(403).json({ error: 'Incorrect password' });
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(`truncate table ${WIPE_TABLES.join(', ')} restart identity`);
    await client.query('commit');
  } catch (e) { await client.query('rollback').catch(() => {}); throw e; } finally { client.release(); }
  await setFlag('factory_reset', new Date().toISOString());   // seed must not re-create the env bootstrap admin
  res.json({ ok: true, message: 'All customer, staff and booking data was erased. Create the new admin account to continue.' });
});
