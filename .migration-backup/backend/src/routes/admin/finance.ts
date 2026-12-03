import { Router } from 'express';
import { z } from 'zod';
import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { db, pool } from '../../db/client.js';
import { bookings, cateringRequests, quotationVersions, payments, expenses, eventTasks, users } from '../../db/schema.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';
import { intParams, body } from '../../lib/validate.js';
import { nextNo } from '../../lib/numbers.js';
import { notifyUser, logAct } from '../../lib/notify.js';
import { receiptHtml } from '../../lib/receiptPdf.js';
import { renderPdf } from '../../lib/quotePdf.js';
import { getBusiness } from '../../lib/business.js';

export const adminFinance = intParams(Router());
adminFinance.use(requireAuth, requireStaff);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const amount = z.number().positive().max(100_000_000).refine((n) => Math.round(n * 100) === n * 100 || Math.abs(Math.round(n * 100) - n * 100) < 1e-6, 'Max 2 decimals');

async function ledger(tx: any, bookingId: number) {
  const [b] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)); if (!b) return null;
  const [v] = await tx.select().from(quotationVersions).where(eq(quotationVersions.id, b.quotationVersionId));
  const [r] = await tx.select().from(cateringRequests).where(eq(cateringRequests.id, b.requestId));
  const [{ paid }] = (await tx.execute(sql`select coalesce(sum(amount),0)::float as paid from payments where booking_id=${bookingId} and status='received'`)).rows;
  const grand = Number(v?.grandTotal ?? 0);
  return { b, v, r, grandTotal: grand, paid: Number(paid), balance: Math.round((grand - Number(paid)) * 100) / 100 };
}

// Per-booking ledger + all payments
adminFinance.get('/bookings/:id/ledger', requirePerm('payments.view'), async (req, res) => {
  const id = Number(req.params.id); const l = await ledger(db, id); if (!l) return res.status(404).json({ error: 'Booking not found' });
  const pays = await db.select().from(payments).where(eq(payments.bookingId, id)).orderBy(desc(payments.createdAt));
  const exp = await db.select().from(expenses).where(eq(expenses.bookingId, id)).orderBy(desc(expenses.spentOn));
  const spent = exp.reduce((a, e) => a + Number(e.amount), 0);
  res.json({ bookingNo: l.b.bookingNo, customerName: l.r.customerName, grandTotal: l.grandTotal, paid: l.paid, balance: l.balance, expensesTotal: spent, payments: pays, expenses: exp });
});
adminFinance.get('/payments', requirePerm('payments.view'), async (req, res) => {
  const { from, to } = req.query as Record<string, string | undefined>;
  const c = [] as any[]; if (from) c.push(gte(payments.paidOn, from)); if (to) c.push(lte(payments.paidOn, to));
  res.json(await db.select({ id: payments.id, receiptNo: payments.receiptNo, amount: payments.amount, method: payments.method, reference: payments.reference, paidOn: payments.paidOn, status: payments.status, bookingId: payments.bookingId, bookingNo: bookings.bookingNo, customerName: cateringRequests.customerName })
    .from(payments).innerJoin(bookings, eq(bookings.id, payments.bookingId)).innerJoin(cateringRequests, eq(cateringRequests.id, bookings.requestId)).where(c.length ? and(...c) : undefined).orderBy(desc(payments.paidOn), desc(payments.id)).limit(500));
});
// Outstanding balances across confirmed bookings
adminFinance.get('/outstanding', requirePerm('payments.view'), async (_q, res) => {
  const { rows } = await pool.query(`select b.id, b.booking_no, b.event_date::text, r.customer_name, r.customer_phone, v.grand_total::float as total,
      coalesce((select sum(p.amount) from payments p where p.booking_id=b.id and p.status='received'),0)::float as paid
    from bookings b join catering_requests r on r.id=b.request_id join quotation_versions v on v.id=b.quotation_version_id where b.status='confirmed' order by b.event_date`);
  res.json(rows.map((x) => ({ ...x, balance: Math.round((x.total - x.paid) * 100) / 100 })).filter((x) => x.balance > 0));
});

adminFinance.post('/bookings/:id/payments', requirePerm('payments.manage'), body(z.object({ amount, method: z.enum(['cash', 'upi', 'bank_transfer', 'card', 'cheque', 'other']), reference: z.string().trim().max(80).optional(), paidOn: date, note: z.string().trim().max(300).optional() })), async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'pay:' + id}))`);
    const l = await ledger(tx, id); if (!l) return { code: 404, error: 'Booking not found' };
    if (l.b.status === 'cancelled') return { code: 409, error: 'This booking is cancelled' };
    if (req.body.paidOn > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) return { code: 422, error: 'Payment date cannot be in the future' };
    if (req.body.amount > l.balance + 0.001) return { code: 422, error: `Amount exceeds the balance due (₹${l.balance})` };
    const [p] = await tx.insert(payments).values({ receiptNo: await nextNo(tx, 'RC'), bookingId: id, amount: String(req.body.amount), method: req.body.method, reference: req.body.reference ?? null, paidOn: req.body.paidOn, note: req.body.note ?? null, recordedBy: req.user!.id }).returning();
    await notifyUser(tx, l.r.userId, 'Payment received', `We received ₹${req.body.amount} for ${l.b.bookingNo}. Receipt ${p.receiptNo}.`, l.r.id);
    await logAct(tx, req.user!.id, 'payment.record', 'payment', p.receiptNo, { amount: req.body.amount, booking: l.b.bookingNo });
    return { p, balance: Math.round((l.balance - req.body.amount) * 100) / 100 };
  });
  if ('error' in out) return res.status(out.code!).json({ error: out.error });
  res.status(201).json(out);
});
// Payments are never deleted: they are voided with a reason (audit trail).
adminFinance.post('/payments/:id/void', requirePerm('payments.manage'), body(z.object({ reason: z.string().trim().min(3).max(300) })), async (req, res) => {
  const [p] = await db.update(payments).set({ status: 'void', voidReason: req.body.reason }).where(and(eq(payments.id, Number(req.params.id)), eq(payments.status, 'received'))).returning();
  if (!p) return res.status(404).json({ error: 'Payment not found or already void' });
  await logAct(db, req.user!.id, 'payment.void', 'payment', p.receiptNo, { reason: req.body.reason }); res.json(p);
});
adminFinance.get('/payments/:id/receipt', requirePerm('payments.view'), async (req, res) => {
  const [p] = await db.select().from(payments).where(eq(payments.id, Number(req.params.id))); if (!p) return res.status(404).json({ error: 'Not found' });
  const l = await ledger(db, p.bookingId)!;
  const pdf = await renderPdf(receiptHtml(p, l!.b, l!.r, { grandTotal: l!.grandTotal, paid: l!.paid }, await getBusiness()));
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${p.receiptNo}.pdf"` }).send(pdf);
});

// ── Expenses ──
const expBody = z.object({ bookingId: z.number().int().positive().nullable().optional(), category: z.enum(['ingredients', 'labour', 'transport', 'rent', 'utilities', 'equipment', 'decoration', 'other', 'rice', 'vegetables', 'grocery', 'oil', 'meat', 'seafood', 'staff_wages', 'fuel', 'cooking', 'equipment_rental']), amount, spentOn: date, vendor: z.string().trim().max(100).optional(), note: z.string().trim().max(300).optional(), paymentMethod: z.enum(['cash', 'upi', 'bank_transfer', 'card', 'cheque', 'other']).nullable().optional(), receiptUrl: z.string().trim().max(300).nullable().optional() });
adminFinance.get('/expenses', requirePerm('expenses.manage'), async (req, res) => {
  const { from, to, bookingId } = req.query as Record<string, string | undefined>;
  const c = [] as any[]; if (from) c.push(gte(expenses.spentOn, from)); if (to) c.push(lte(expenses.spentOn, to)); if (bookingId) c.push(eq(expenses.bookingId, Number(bookingId)));
  res.json(await db.select().from(expenses).where(c.length ? and(...c) : undefined).orderBy(desc(expenses.spentOn), desc(expenses.id)).limit(500));
});
adminFinance.post('/expenses', requirePerm('expenses.manage'), body(expBody), async (req, res) => {
  if (req.body.bookingId) { const [b] = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.id, req.body.bookingId)); if (!b) return res.status(422).json({ error: 'Booking not found' }); }
  const [e] = await db.insert(expenses).values({ ...req.body, bookingId: req.body.bookingId ?? null, amount: String(req.body.amount), recordedBy: req.user!.id }).returning();
  await logAct(db, req.user!.id, 'expense.create', 'expense', e.id, { amount: req.body.amount, category: req.body.category }); res.status(201).json(e);
});
adminFinance.patch('/expenses/:id', requirePerm('expenses.manage'), body(expBody.partial()), async (req, res) => {
  const set: any = { ...req.body }; if (set.amount !== undefined) set.amount = String(set.amount);
  const [e] = await db.update(expenses).set(set).where(eq(expenses.id, Number(req.params.id))).returning(); if (!e) return res.status(404).json({ error: 'Not found' });
  await logAct(db, req.user!.id, 'expense.update', 'expense', e.id); res.json(e);
});
adminFinance.delete('/expenses/:id', requirePerm('expenses.manage'), async (req, res) => {
  const [e] = await db.delete(expenses).where(eq(expenses.id, Number(req.params.id))).returning(); if (!e) return res.status(404).json({ error: 'Not found' });
  await logAct(db, req.user!.id, 'expense.delete', 'expense', e.id, { amount: e.amount, category: e.category }); res.json({ ok: true });
});

// ── Event workspace: tasks + notes per booking ──
adminFinance.get('/bookings/:id/workspace', requirePerm('workspace.view'), async (req, res) => {
  const id = Number(req.params.id);
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id)); if (!b) return res.status(404).json({ error: 'Booking not found' });
  const [r] = await db.select().from(cateringRequests).where(eq(cateringRequests.id, b.requestId));
  const tasks = await pool.query(`select t.*, u.name as assignee_name from event_tasks t left join users u on u.id=t.assigned_to where t.booking_id=$1 order by t.status='done', t.due_date nulls last, t.id`, [id]);
  const menu = await pool.query(`select name_ta, quantity, food_type from request_items where request_id=$1 order by id`, [b.requestId]);
  res.json({ booking: b, event: { customerName: r.customerName, customerPhone: r.customerPhone, functionType: r.functionType, guests: r.guestCount, venueName: r.venueName, venueAddress: r.venueAddress, eventTime: r.eventTime, foodPref: r.foodPref }, menu: menu.rows, tasks: tasks.rows });
});
adminFinance.put('/bookings/:id/workspace-notes', requirePerm('workspace.manage'), body(z.object({ notes: z.string().max(5000) })), async (req, res) => {
  const [b] = await db.update(bookings).set({ workspaceNotes: req.body.notes }).where(eq(bookings.id, Number(req.params.id))).returning(); b ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' });
});
const taskBody = z.object({ title: z.string().trim().min(2).max(160), assignedTo: z.number().int().positive().nullable().optional(), dueDate: date.nullable().optional(), notes: z.string().trim().max(500).nullable().optional() });
adminFinance.post('/bookings/:id/tasks', requirePerm('workspace.manage'), body(taskBody), async (req, res) => {
  const id = Number(req.params.id); const [b] = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.id, id)); if (!b) return res.status(404).json({ error: 'Booking not found' });
  if (req.body.assignedTo) { const [u] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, req.body.assignedTo)); if (!u || u.role === 'customer') return res.status(422).json({ error: 'Assignee must be a staff member' }); }
  const [t] = await db.insert(eventTasks).values({ ...req.body, bookingId: id, createdBy: req.user!.id }).returning();
  if (t.assignedTo) await notifyUser(db, t.assignedTo, 'New task assigned', t.title);
  await logAct(db, req.user!.id, 'task.create', 'event_task', t.id); res.status(201).json(t);
});
adminFinance.patch('/tasks/:id', requireAuth, requireStaff, body(taskBody.partial().extend({ status: z.enum(['todo', 'doing', 'done']).optional() })), async (req, res) => {
  const id = Number(req.params.id); const [cur] = await db.select().from(eventTasks).where(eq(eventTasks.id, id)); if (!cur) return res.status(404).json({ error: 'Not found' });
  const mine = cur.assignedTo === req.user!.id;
  const canManage = (await import('../../lib/rbac.js')).can(req.user!.role, 'workspace.manage');
  // Assigned staff may only move their own task status; managers may edit everything.
  if (!canManage && !(mine && Object.keys(req.body).every((k) => k === 'status'))) return res.status(403).json({ error: 'You do not have permission to do this' });
  const set: any = { ...req.body }; if (req.body.status) set.completedAt = req.body.status === 'done' ? new Date() : null;
  const [t] = await db.update(eventTasks).set(set).where(eq(eventTasks.id, id)).returning(); await logAct(db, req.user!.id, 'task.update', 'event_task', id, req.body); res.json(t);
});
adminFinance.delete('/tasks/:id', requirePerm('workspace.manage'), async (req, res) => { await db.delete(eventTasks).where(eq(eventTasks.id, Number(req.params.id))); res.json({ ok: true }); });
adminFinance.get('/my-tasks', requirePerm('workspace.view'), async (req, res) => {
  const { rows } = await pool.query(`select t.id, t.title, t.status, t.due_date::text, b.booking_no, b.event_date::text from event_tasks t join bookings b on b.id=t.booking_id where t.assigned_to=$1 and t.status <> 'done' order by t.due_date nulls last`, [req.user!.id]); res.json(rows);
});

// Planned (estimated) cost of an event; actual costs are the expenses recorded against the booking.
adminFinance.put('/bookings/:id/estimate', requirePerm('expenses.manage'), body(z.object({ estimatedCost: z.number().min(0).max(100000000).nullable() })), async (req, res) => {
  const [b] = await db.update(bookings).set({ estimatedCost: req.body.estimatedCost == null ? null : String(req.body.estimatedCost) }).where(eq(bookings.id, Number(req.params.id))).returning({ id: bookings.id });
  if (!b) return res.status(404).json({ error: 'Booking not found' }); await logAct(db, req.user!.id, 'booking.estimate', 'booking', b.id, { estimatedCost: req.body.estimatedCost }); res.json({ ok: true });
});
