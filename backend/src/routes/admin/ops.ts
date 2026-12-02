import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { and, asc, desc, eq, sql, gte, lte, ilike, or } from 'drizzle-orm';
import { db, pool } from '../../db/client.js';
import { cateringRequests, quotations, quotationVersions, bookings, slotSettings, blockedDates, users, customerNotes, feedback, requestStatusHistory } from '../../db/schema.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm, STAFF_ROLES } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';
import { intParams, body } from '../../lib/validate.js';
import { nextNo } from '../../lib/numbers.js';
import { notifyUser, logAct } from '../../lib/notify.js';
import { tamilMonthGrid } from '../../lib/tamilCalendar.js';
import { phoneSchema } from '../auth.js';

export const adminOps = intParams(Router());
adminOps.use(requireAuth, requireStaff);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const slot = z.enum(['morning', 'afternoon', 'evening']);

/** Is a slot free on a date? Call inside a transaction holding the date lock. */
async function slotCheck(tx: any, d: string, s: string, ignoreBookingId?: number) {
  const [st] = await tx.select().from(slotSettings).where(eq(slotSettings.slot, s as any));
  if (!st || !st.active) return { ok: false, reason: 'This slot is not available for booking' };
  const blocks = await tx.select().from(blockedDates).where(eq(blockedDates.date, d));
  const b = blocks.find((x: any) => !x.slot || x.slot === s);
  if (b) return { ok: false, reason: `Date is blocked${b.reason ? ': ' + b.reason : ''}` };
  const rows = await tx.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.eventDate, d), eq(bookings.slot, s as any), eq(bookings.status, 'confirmed')));
  const n = rows.filter((x: any) => x.id !== ignoreBookingId).length;
  if (n >= st.maxEvents) return { ok: false, reason: `This slot is already booked on ${d}` };
  return { ok: true, reason: '' };
}
const lockDate = (tx: any, d: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'bk:' + d}))`);

// ── Booking confirmation: Admin / Super Admin / Booking Manager (perm bookings.manage) ──
adminOps.post('/requests/:id/confirm', requirePerm('bookings.manage'), body(z.object({ slot, eventDate: date.optional() })), async (req, res) => {
  const id = Number(req.params.id);
  try {
    const out = await db.transaction(async (tx) => {
      const [r0] = await tx.select().from(cateringRequests).where(eq(cateringRequests.id, id)); if (!r0) return { code: 404, error: 'Request not found' };
      const d = req.body.eventDate ?? r0.eventDate; await lockDate(tx, d);
      const [r] = await tx.select().from(cateringRequests).where(eq(cateringRequests.id, id)).for('update');
      if (r.status !== 'quote_approved') return { code: 409, error: 'Only requests with an approved quotation can be confirmed' };
      const [q] = await tx.select().from(quotations).where(eq(quotations.requestId, id));
      const [v] = await tx.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, q.id), eq(quotationVersions.status, 'approved')));
      if (!v) return { code: 409, error: 'No approved quotation version found' };
      const c = await slotCheck(tx, d, req.body.slot); if (!c.ok) return { code: 409, error: c.reason };
      const [bk] = await tx.insert(bookings).values({ bookingNo: await nextNo(tx, 'BK'), requestId: id, quotationVersionId: v.id, eventDate: d, slot: req.body.slot, confirmedBy: req.user!.id }).returning();
      await tx.update(cateringRequests).set({ status: 'confirmed', eventDate: d, updatedAt: new Date() }).where(eq(cateringRequests.id, id));
      await tx.insert(requestStatusHistory).values({ requestId: id, status: 'confirmed', note: `${bk.bookingNo} • ${req.body.slot}`, changedBy: req.user!.id });
      await notifyUser(tx, r.userId, 'Booking confirmed', `Your event on ${d} (${req.body.slot}) is confirmed. Booking ${bk.bookingNo}.`, id);
      await logAct(tx, req.user!.id, 'booking.confirm', 'booking', bk.bookingNo, { date: d, slot: req.body.slot });
      return { bk };
    });
    if ('error' in out) return res.status(out.code!).json({ error: out.error });
    res.status(201).json(out.bk);
  } catch (e: any) { if (e?.code === '23505') return res.status(409).json({ error: 'This request already has a booking' }); throw e; }
});

adminOps.get('/bookings', requirePerm('calendar.view'), async (req, res) => {
  const { status, from, to } = req.query as Record<string, string | undefined>;
  const c = [] as any[]; if (status) c.push(eq(bookings.status, status as any)); if (from) c.push(gte(bookings.eventDate, from)); if (to) c.push(lte(bookings.eventDate, to));
  res.json(await db.select({ id: bookings.id, bookingNo: bookings.bookingNo, requestId: bookings.requestId, eventDate: bookings.eventDate, slot: bookings.slot, status: bookings.status,
    customerName: cateringRequests.customerName, customerPhone: cateringRequests.customerPhone, functionType: cateringRequests.functionType, guestCount: cateringRequests.guestCount, venueName: cateringRequests.venueName,
    grandTotal: quotationVersions.grandTotal, balanceAmount: quotationVersions.balanceAmount })
    .from(bookings).innerJoin(cateringRequests, eq(cateringRequests.id, bookings.requestId)).leftJoin(quotationVersions, eq(quotationVersions.id, bookings.quotationVersionId))
    .where(c.length ? and(...c) : undefined).orderBy(asc(bookings.eventDate), asc(bookings.slot)).limit(500)
    .then(async (rows) => {
      if (!rows.length) return rows;
      const ids = rows.map((r) => r.requestId), bids = rows.map((r) => r.id);
      const items = (await pool.query(`select request_id, name_ta, quantity, food_type from request_items where request_id = any($1::int[]) order by id`, [ids])).rows;
      const paid = (await pool.query(`select booking_id, coalesce(sum(amount),0)::float as paid from payments where status='received' and booking_id = any($1::int[]) group by 1`, [bids])).rows;
      const pref = (await pool.query(`select id, food_pref, event_time from catering_requests where id = any($1::int[])`, [ids])).rows;
      return rows.map((r) => ({ ...r, foodPref: pref.find((p) => p.id === r.requestId)?.food_pref, eventTime: pref.find((p) => p.id === r.requestId)?.event_time, paid: paid.find((p) => p.booking_id === r.id)?.paid ?? 0,
        menu: items.filter((i) => i.request_id === r.requestId).map((i) => ({ nameTa: i.name_ta, quantity: i.quantity, foodType: i.food_type })) }));
    }));
});
adminOps.post('/bookings/:id/cancel', requirePerm('bookings.manage'), body(z.object({ reason: z.string().trim().min(3).max(300) })), async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [b] = await tx.select().from(bookings).where(eq(bookings.id, id)); if (!b) return { code: 404, error: 'Not found' };
    if (b.status !== 'confirmed') return { code: 409, error: 'Only confirmed bookings can be cancelled' };
    await tx.update(bookings).set({ status: 'cancelled', cancelledReason: req.body.reason }).where(eq(bookings.id, id));
    const [r] = await tx.update(cateringRequests).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(cateringRequests.id, b.requestId)).returning();
    await tx.insert(requestStatusHistory).values({ requestId: r.id, status: 'cancelled', note: req.body.reason, changedBy: req.user!.id });
    await notifyUser(tx, r.userId, 'Booking cancelled', `Booking ${b.bookingNo} was cancelled. ${req.body.reason}`, r.id);
    await logAct(tx, req.user!.id, 'booking.cancel', 'booking', b.bookingNo, { reason: req.body.reason });
    return { ok: true };
  });
  'error' in out ? res.status(out.code!).json({ error: out.error }) : res.json(out);
});
adminOps.post('/bookings/:id/complete', requirePerm('bookings.manage'), async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [b] = await tx.select().from(bookings).where(eq(bookings.id, id)); if (!b) return { code: 404, error: 'Not found' };
    if (b.status !== 'confirmed') return { code: 409, error: 'Only confirmed bookings can be completed' };
    await tx.update(bookings).set({ status: 'completed' }).where(eq(bookings.id, id));
    await tx.update(cateringRequests).set({ status: 'completed', updatedAt: new Date() }).where(eq(cateringRequests.id, b.requestId));
    await tx.insert(requestStatusHistory).values({ requestId: b.requestId, status: 'completed', changedBy: req.user!.id });
    await notifyUser(tx, (await tx.select({ u: cateringRequests.userId }).from(cateringRequests).where(eq(cateringRequests.id, b.requestId)))[0].u, 'Your invoice is ready', `Your event ${b.bookingNo} is completed. Thank you! Your invoice is ready — open it in the app (Bookings) to view or download the PDF.`, b.requestId);
    await logAct(tx, req.user!.id, 'booking.complete', 'booking', b.bookingNo); return { ok: true, bookingId: id };
  });
  'error' in out ? res.status(out.code!).json({ error: out.error }) : res.json(out);
});

// ── Calendar ──
// Status colours: request_pending, quote_sent, approved, confirmed, completed, cancelled
adminOps.get('/calendar', requirePerm('calendar.view'), async (req, res) => {
  const p = z.object({ from: date, to: date }).safeParse(req.query); if (!p.success) return res.status(400).json({ error: 'from and to (YYYY-MM-DD) are required' });
  const { from, to } = p.data;
  if (new Date(to).getTime() - new Date(from).getTime() > 400 * 86400000) return res.status(400).json({ error: 'Range too large' });
  const { rows } = await pool.query(`
    select r.id as request_id, r.request_no, r.customer_name, r.customer_phone, r.function_type, r.guest_count, r.venue_name, r.event_time, r.event_date::text as event_date,
           b.id as booking_id, b.booking_no, b.slot, b.status as bstatus, r.status as rstatus
    from catering_requests r left join bookings b on b.request_id = r.id
    where (coalesce(b.event_date, r.event_date) between $1 and $2) and not (r.status = 'cancelled' and b.id is null)`, [from, to]);
  const mapS = (x: any) => x.bstatus === 'completed' ? 'completed' : x.bstatus === 'cancelled' || x.rstatus === 'cancelled' ? 'cancelled' : x.bstatus === 'confirmed' ? 'confirmed'
    : x.rstatus === 'quote_approved' ? 'approved' : x.rstatus === 'quote_sent' || x.rstatus === 'changes_requested' ? 'quote_sent' : 'request_pending';
  const events = rows.map((x) => ({ requestId: x.request_id, requestNo: x.request_no, bookingId: x.booking_id, bookingNo: x.booking_no, date: x.event_date, slot: x.slot ?? (/^afternoon/i.test(x.event_time) ? 'afternoon' : /^evening|night/i.test(x.event_time) ? 'evening' : 'morning'),
    slotFixed: !!x.slot, status: mapS(x), customerName: x.customer_name, customerPhone: x.customer_phone, functionType: x.function_type, guests: x.guest_count, venue: x.venue_name }));
  const blocked = await db.select().from(blockedDates).where(and(gte(blockedDates.date, from), lte(blockedDates.date, to)));
  res.json({ events, blocked, slots: await db.select().from(slotSettings).orderBy(asc(slotSettings.startTime)) });
});
adminOps.get('/availability', requirePerm('calendar.view'), async (req, res) => {
  const p = date.safeParse(req.query.date); if (!p.success) return res.status(400).json({ error: 'date required' });
  const slots = await db.select().from(slotSettings).orderBy(asc(slotSettings.startTime));
  const out = [] as any[]; for (const s of slots) { const c = await slotCheck(db, p.data, s.slot); out.push({ slot: s.slot, label: s.label, startTime: s.startTime, endTime: s.endTime, available: c.ok, reason: c.reason }); }
  res.json(out);
});
adminOps.get('/tamil-calendar', requirePerm('calendar.view'), (req, res) => {
  const p = z.object({ year: z.coerce.number().int().min(1950).max(2100), month: z.coerce.number().int().min(1).max(12) }).safeParse(req.query);
  if (!p.success) return res.status(400).json({ error: 'year and month required' });
  res.json({ note: 'Computed from astronomical positions for Chennai (Lahiri ayanamsa). A planning aid — confirm auspicious timings with your priest.', days: tamilMonthGrid(p.data.year, p.data.month) });
});

// ── Settings: slots and blocked dates ──
adminOps.get('/settings/slots', requirePerm('calendar.view'), async (_q, res) => res.json(await db.select().from(slotSettings).orderBy(asc(slotSettings.startTime))));
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
adminOps.put('/settings/slots/:slot', requirePerm('settings.manage'), body(z.object({ label: z.string().trim().min(2).max(40), startTime: hhmm, endTime: hhmm, maxEvents: z.number().int().min(1).max(10), active: z.boolean() })), async (req, res) => {
  const s = slot.safeParse(req.params.slot); if (!s.success) return res.status(400).json({ error: 'Unknown slot' });
  const [u] = await db.update(slotSettings).set(req.body).where(eq(slotSettings.slot, s.data)).returning(); if (!u) return res.status(404).json({ error: 'Not found' });
  await logAct(db, req.user!.id, 'settings.slot', 'slot', s.data, req.body); res.json(u);
});
adminOps.get('/settings/blocked-dates', requirePerm('calendar.view'), async (_q, res) => res.json(await db.select().from(blockedDates).orderBy(asc(blockedDates.date))));
adminOps.post('/settings/blocked-dates', requirePerm('settings.manage'), body(z.object({ date, slot: slot.nullable().optional(), reason: z.string().trim().max(200).optional() })), async (req, res) => {
  const [b] = await db.insert(blockedDates).values({ date: req.body.date, slot: req.body.slot ?? null, reason: req.body.reason ?? null, createdBy: req.user!.id }).returning();
  await logAct(db, req.user!.id, 'settings.block', 'blocked_date', b.id, req.body); res.status(201).json(b);
});
adminOps.delete('/settings/blocked-dates/:id', requirePerm('settings.manage'), async (req, res) => {
  await db.delete(blockedDates).where(eq(blockedDates.id, Number(req.params.id))); await logAct(db, req.user!.id, 'settings.unblock', 'blocked_date', String(req.params.id)); res.json({ ok: true });
});

// ── CRM (mobile number is the primary search key) ──
adminOps.get('/customers', requirePerm('crm.view'), async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 40);
  const digits = q.replace(/\D/g, '');
  const cond = !q ? undefined : digits.length >= 3 && digits.length === q.replace(/[\s+-]/g, '').length ? ilike(users.phone, `%${digits}%`) : or(ilike(users.name, `%${q}%`), ilike(users.phone, `%${digits || '@@'}%`));
  const { rows } = await pool.query(`select u.id, u.name, u.phone, u.email, u.created_at,
      (select count(*)::int from catering_requests r where r.user_id=u.id) as requests,
      (select count(*)::int from bookings b join catering_requests r on r.id=b.request_id where r.user_id=u.id and b.status in ('confirmed','completed')) as bookings
    from users u where u.role='customer' ${q ? `and (u.phone like $1 or u.name ilike $2)` : ''} order by (u.phone = $3) desc, u.created_at desc limit 100`.replace('$3', q ? '$3' : "''"),
    q ? [`%${digits || '@@'}%`, `%${q}%`, digits] : []);
  void cond; res.json(rows);
});
adminOps.get('/customers/:id', requirePerm('crm.view'), async (req, res) => {
  const id = Number(req.params.id);
  const [u] = await db.select({ id: users.id, name: users.name, phone: users.phone, email: users.email, createdAt: users.createdAt }).from(users).where(and(eq(users.id, id), eq(users.role, 'customer'))); if (!u) return res.status(404).json({ error: 'Customer not found' });
  const requests = await db.select({ id: cateringRequests.id, requestNo: cateringRequests.requestNo, status: cateringRequests.status, functionType: cateringRequests.functionType, eventDate: cateringRequests.eventDate, guestCount: cateringRequests.guestCount, estimatedTotal: cateringRequests.estimatedTotal }).from(cateringRequests).where(eq(cateringRequests.userId, id)).orderBy(desc(cateringRequests.createdAt));
  const bks = await pool.query(`select b.id, b.booking_no, b.event_date::text, b.slot, b.status, v.grand_total::float as total from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where r.user_id=$1 order by b.event_date desc`, [id]);
  const quotes = await pool.query(`select q.id, q.quote_no, q.status, q.current_version, r.request_no from quotations q join catering_requests r on r.id=q.request_id where r.user_id=$1 order by q.created_at desc`, [id]);
  const notes = await db.select().from(customerNotes).where(eq(customerNotes.userId, id)).orderBy(desc(customerNotes.createdAt));
  const fb = await pool.query(`select f.id, f.rating, f.comment, f.created_at, b.booking_no from feedback f join bookings b on b.id=f.booking_id where f.user_id=$1 order by f.created_at desc`, [id]);
  res.json({ ...u, requests, bookings: bks.rows, quotations: quotes.rows, notes, feedback: fb.rows });
});
adminOps.post('/customers/:id/notes', requirePerm('crm.manage'), body(z.object({ note: z.string().trim().min(1).max(1000) })), async (req, res) => {
  const id = Number(req.params.id);
  const [u] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, id), eq(users.role, 'customer'))); if (!u) return res.status(404).json({ error: 'Customer not found' });
  const [n] = await db.insert(customerNotes).values({ userId: id, note: req.body.note, createdBy: req.user!.id }).returning(); res.status(201).json(n);
});

// ── Staff accounts (Super Admin only) ──
adminOps.get('/staff', requirePerm('staff.manage'), async (_q, res) => res.json(await db.select({ id: users.id, name: users.name, phone: users.phone, email: users.email, role: users.role, active: users.active }).from(users).where(sql`${users.role} <> 'customer'`).orderBy(asc(users.id))));
adminOps.post('/staff', requirePerm('staff.manage'), body(z.object({ name: z.string().trim().min(2).max(80), phone: phoneSchema, password: z.string().min(10).max(100), role: z.enum(STAFF_ROLES) })), async (req, res) => {
  try { const [u] = await db.insert(users).values({ name: req.body.name, phone: req.body.phone, passwordHash: await bcrypt.hash(req.body.password, 12), role: req.body.role }).returning({ id: users.id, name: users.name, phone: users.phone, role: users.role });
    await logAct(db, req.user!.id, 'staff.create', 'user', u.id, { role: u.role }); res.status(201).json(u); } catch { res.status(409).json({ error: 'This phone number is already registered' }); } });
adminOps.patch('/staff/:id', requirePerm('staff.manage'), body(z.object({ role: z.enum(STAFF_ROLES).optional(), active: z.boolean().optional() })), async (req, res) => {
  const id = Number(req.params.id); if (id === req.user!.id) return res.status(409).json({ error: 'You cannot change your own role or status' });
  const [u] = await db.update(users).set(req.body).where(and(eq(users.id, id), sql`${users.role} <> 'customer'`)).returning({ id: users.id, role: users.role, active: users.active });
  if (!u) return res.status(404).json({ error: 'Not found' }); await logAct(db, req.user!.id, 'staff.update', 'user', id, req.body); res.json(u);
});
