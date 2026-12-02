import { Router } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq, ilike, or, gte, lte, sql, inArray } from 'drizzle-orm';
import { db, pool } from '../../db/client.js';
import { cateringRequests, requestItems, requestStatusHistory, dishes, packages, users, quotations, quotationVersions, bookings, notifications } from '../../db/schema.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm, can, PERMS } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';
import { intParams, body } from '../../lib/validate.js';
import { notifyUser, logAct } from '../../lib/notify.js';

export const adminCore = intParams(Router());
adminCore.use(requireAuth, requireStaff);

adminCore.get('/me', async (req, res) => { const [u] = await db.select({ name: users.name, username: users.username, phone: users.phone }).from(users).where(eq(users.id, req.user!.id)); res.json({ id: req.user!.id, role: req.user!.role, name: u?.name, username: u?.username ?? null, phone: u?.phone, permissions: PERMS[req.user!.role] ?? [] }); });

// ── Dashboard: every figure comes from the database ──
adminCore.get('/dashboard', requirePerm('dashboard.view'), async (_req, res) => {
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
  const [k] = await q(`select
      count(*) filter (where status='submitted')::int as new_requests,
      count(*) filter (where status in ('submitted','under_review','changes_requested'))::int as pending_quotes,
      count(*) filter (where status='quote_approved')::int as approved_quotes,
      count(*) filter (where status='confirmed')::int as confirmed_bookings
    from catering_requests`);
  const [ev] = await q(`select count(*) filter (where status='confirmed' and event_date >= current_date)::int as upcoming,
      count(*) filter (where status='confirmed' and event_date = current_date)::int as today from bookings`);
  const [money] = await q(`select coalesce(sum(v.grand_total),0)::float as confirmed_value, coalesce((select sum(p.amount) from payments p join bookings b2 on b2.id=p.booking_id where p.status='received' and b2.status in ('confirmed','completed')),0)::float as received
      from bookings b join quotation_versions v on v.id = b.quotation_version_id where b.status in ('confirmed','completed')`);
  const monthly = await q(`select to_char(date_trunc('month', b.event_date),'YYYY-MM') as month, coalesce(sum(v.grand_total),0)::float as value, count(*)::int as bookings
      from bookings b join quotation_versions v on v.id = b.quotation_version_id where b.status in ('confirmed','completed') and b.event_date >= date_trunc('month', current_date) - interval '5 months'
      group by 1 order by 1`);
  const byStatus = await q(`select status, count(*)::int as count from catering_requests group by status order by count desc`);
  const recentRequests = await q(`select id, request_no, customer_name, function_type, event_date, guest_count, status, created_at from catering_requests order by created_at desc limit 6`);
  const recentBookings = await q(`select b.id, b.booking_no, b.event_date, b.slot, r.customer_name, r.function_type, v.grand_total::float as total from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where b.status='confirmed' order by b.confirmed_at desc limit 6`);
  const upcoming = await q(`select b.id, b.booking_no, b.event_date, b.slot, r.customer_name, r.function_type, r.guest_count, r.venue_name from bookings b join catering_requests r on r.id=b.request_id where b.status='confirmed' and b.event_date >= current_date order by b.event_date, b.slot limit 8`);
  res.json({
    kpis: { newRequests: k.new_requests, pendingQuotes: k.pending_quotes, approvedQuotes: k.approved_quotes, confirmedBookings: k.confirmed_bookings, upcomingEvents: ev.upcoming, todaysEvents: ev.today,
      confirmedValue: money.confirmed_value, received: money.received, balanceDue: Math.round((money.confirmed_value - money.received) * 100) / 100 },
    note: 'Received = payments recorded by the accounts team (voided payments excluded). Balance due = confirmed booking value minus received.',
    monthly, byStatus, recentRequests, recentBookings, upcoming,
  });
});

// ── Requests ──
adminCore.get('/requests', requirePerm('requests.view'), async (req, res) => {
  const { status, q, from, to } = req.query as Record<string, string | undefined>;
  const c = [] as any[];
  if (status) c.push(eq(cateringRequests.status, status as any));
  if (from) c.push(gte(cateringRequests.eventDate, from)); if (to) c.push(lte(cateringRequests.eventDate, to));
  if (q) c.push(or(ilike(cateringRequests.customerPhone, `%${q}%`), ilike(cateringRequests.customerName, `%${q}%`), ilike(cateringRequests.requestNo, `%${q}%`)));
  const rows = await db.select().from(cateringRequests).where(c.length ? and(...c) : undefined).orderBy(desc(cateringRequests.createdAt)).limit(200);
  // every selected dish travels with the request so the list can show the menu without opening each one
  const items = rows.length ? (await pool.query(`select i.request_id, i.name_ta, i.quantity, i.food_type, i.is_extra from request_items i where i.request_id = any($1::int[]) order by i.id`, [rows.map((r) => r.id)])).rows : [];
  const pk = rows.some((r) => r.packageId) ? (await pool.query(`select id, name_ta from packages where id = any($1::int[])`, [rows.map((r) => r.packageId).filter(Boolean)])).rows : [];
  res.json(rows.map((r) => ({ ...r, packageName: pk.find((p) => p.id === r.packageId)?.name_ta ?? null, menu: items.filter((i) => i.request_id === r.id).map((i) => ({ nameTa: i.name_ta, quantity: i.quantity, foodType: i.food_type, extra: i.is_extra })) })));
});

const suggestSlot = (t: string) => /^afternoon/i.test(t) ? 'afternoon' : /^evening|night/i.test(t) ? 'evening' : /^morning/i.test(t) ? 'morning' : null;
adminCore.get('/requests/:id', requirePerm('requests.view'), async (req, res) => {
  const id = Number(req.params.id); if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  const [r] = await db.select().from(cateringRequests).where(eq(cateringRequests.id, id)); if (!r) return res.status(404).json({ error: 'Request not found' });
  const items = await db.select().from(requestItems).where(eq(requestItems.requestId, id)).orderBy(asc(requestItems.id));
  const history = await db.select().from(requestStatusHistory).where(eq(requestStatusHistory.requestId, id)).orderBy(asc(requestStatusHistory.createdAt));
  const [pkg] = r.packageId ? await db.select().from(packages).where(eq(packages.id, r.packageId)) : [];
  const [quote] = await db.select().from(quotations).where(eq(quotations.requestId, id));
  const versions = quote ? await db.select().from(quotationVersions).where(eq(quotationVersions.quotationId, quote.id)).orderBy(asc(quotationVersions.version)) : [];
  const [booking] = await db.select().from(bookings).where(eq(bookings.requestId, id));
  res.json({ ...r, suggestedSlot: suggestSlot(r.eventTime), items, history, package: pkg ?? null, quotation: quote ? { ...quote, versions } : null, booking: booking ?? null });
});

adminCore.patch('/requests/:id', requirePerm('requests.manage'), body(z.object({ internalNotes: z.string().max(4000).nullable().optional(), status: z.enum(['under_review', 'cancelled']).optional(), cancelReason: z.string().max(300).optional() })), async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [r] = await tx.select().from(cateringRequests).where(eq(cateringRequests.id, id)); if (!r) return null;
    const set: any = { updatedAt: new Date() };
    if (req.body.internalNotes !== undefined) set.internalNotes = req.body.internalNotes;
    if (req.body.status) {
      if (r.status === 'confirmed' || r.status === 'completed') return { error: 'Confirmed bookings must be cancelled from Bookings' };
      set.status = req.body.status;
      await tx.insert(requestStatusHistory).values({ requestId: id, status: req.body.status, note: req.body.cancelReason ?? null, changedBy: req.user!.id });
      if (req.body.status === 'cancelled') await notifyUser(tx, r.userId, 'Request cancelled', `Your request ${r.requestNo} has been cancelled.`, id);
    }
    const [u] = await tx.update(cateringRequests).set(set).where(eq(cateringRequests.id, id)).returning();
    await logAct(tx, req.user!.id, 'request.update', 'catering_request', r.requestNo, { fields: Object.keys(req.body) });
    return { r: u };
  });
  if (!out) return res.status(404).json({ error: 'Request not found' });
  if ('error' in out) return res.status(409).json(out);
  res.json(out.r);
});

// Admin edits the customer's menu: replace the full dish list.
adminCore.put('/requests/:id/items', requirePerm('requests.manage'), body(z.object({ items: z.array(z.object({ dishId: z.number().int().positive(), quantity: z.number().int().min(1).max(1000), isExtra: z.boolean().default(true) })).max(200), packageId: z.number().int().positive().nullable().optional() })), async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [r] = await tx.select().from(cateringRequests).where(eq(cateringRequests.id, id)); if (!r) return { code: 404, error: 'Request not found' };
    if (['confirmed', 'completed', 'cancelled'].includes(r.status)) return { code: 409, error: 'This request can no longer be edited' };
    const ids = [...new Set(req.body.items.map((i: any) => i.dishId))] as number[];
    const found = ids.length ? await tx.select().from(dishes).where(inArray(dishes.id, ids)) : [];
    if (found.length !== ids.length) return { code: 422, error: 'One or more dishes do not exist' };
    const byId = new Map(found.map((d) => [d.id, d]));
    await tx.delete(requestItems).where(eq(requestItems.requestId, id));
    if (req.body.items.length) await tx.insert(requestItems).values(req.body.items.map((i: any) => { const d = byId.get(i.dishId)!; return { requestId: id, dishId: d.id, nameTa: d.nameTa, foodType: d.foodType, quantity: i.quantity, isExtra: i.isExtra, unitPrice: d.price }; }));
    if (req.body.packageId !== undefined) await tx.update(cateringRequests).set({ packageId: req.body.packageId, updatedAt: new Date() }).where(eq(cateringRequests.id, id));
    await logAct(tx, req.user!.id, 'request.items.update', 'catering_request', r.requestNo, { count: req.body.items.length });
    return { ok: true };
  });
  if ('error' in out) return res.status(out.code!).json({ error: out.error });
  res.json(out);
});
