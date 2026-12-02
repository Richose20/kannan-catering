import { Router } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { payments, cateringRequests, requestItems, requestStatusHistory, dishes, packages, notifications, activityLogs, users, quotations, quotationVersions, bookings } from '../db/schema.js';
import { notifyStaff, logAct } from '../lib/notify.js';
import { quoteHtml, renderPdf } from '../lib/quotePdf.js';
import { receiptHtml } from '../lib/receiptPdf.js';
import { intParams, body } from '../lib/validate.js';
import { requireAuth } from '../lib/auth.js';
import { nextRequestNo } from '../lib/requestNo.js';
import { phoneSchema } from './auth.js';
import { getBusiness } from '../lib/business.js';

export const requestsRouter = intParams(Router());
requestsRouter.use(requireAuth);

const createSchema = z.object({
  customerName: z.string().trim().min(2).max(80), customerPhone: phoneSchema,
  customerEmail: z.string().trim().email().optional().or(z.literal('').transform(() => undefined)),
  customerAddress: z.string().trim().max(300).optional(),
  functionType: z.enum(['wedding', 'reception', 'engagement', 'seemantham', 'birthday', 'corporate', 'other']),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  eventTime: z.string().trim().min(2).max(40),
  venueName: z.string().trim().min(2).max(120), venueAddress: z.string().trim().min(5).max(300),
  guestCount: z.number().int().min(10).max(20000),
  foodPref: z.enum(['veg', 'non_veg', 'both']),
  packageId: z.number().int().positive().nullable().optional(),
  items: z.array(z.object({ dishId: z.number().int().positive(), quantity: z.number().int().min(1).max(1000), isExtra: z.boolean().default(false) })).max(150).default([]),
  specialInstructions: z.string().trim().max(1000).optional(), notes: z.string().trim().max(1000).optional(),
}).refine((v) => v.packageId || v.items.length > 0, { message: 'Select a package or at least one dish', path: ['items'] })
  .refine((v) => new Date(v.eventDate + 'T00:00:00') >= new Date(new Date().toDateString()), { message: 'Event date cannot be in the past', path: ['eventDate'] });

requestsRouter.post('/', body(createSchema), async (req, res) => {
  const b = req.body as z.infer<typeof createSchema>;
  const result = await db.transaction(async (tx) => {
    let pkg: typeof packages.$inferSelect | undefined;
    if (b.packageId) {
      [pkg] = await tx.select().from(packages).where(and(eq(packages.id, b.packageId), eq(packages.active, true)));
      if (!pkg) return { error: 'Selected package is no longer available' as const };
    }
    const ids = [...new Set(b.items.map((i) => i.dishId))];
    const found = ids.length ? await tx.select().from(dishes).where(and(inArray(dishes.id, ids), eq(dishes.active, true))) : [];
    if (found.length !== ids.length) return { error: 'One or more selected dishes are no longer available' as const };
    const byId = new Map(found.map((d) => [d.id, d]));

    // Estimate: package price (per plate x guests, or fixed) + priced extras. Unpriced dishes are quoted by admin.
    let total = pkg?.price ? Number(pkg.price) * (pkg.priceBasis === 'per_plate' ? b.guestCount : 1) : 0;
    let unpriced = !pkg;
    for (const i of b.items) { const d = byId.get(i.dishId)!; if (d.price) total += Number(d.price) * i.quantity; else if (i.isExtra || !pkg) unpriced = true; }
    const estimatedTotal = pkg || total > 0 ? total.toFixed(2) : null;
    const estimateNote = unpriced ? 'Indicative only. Dishes without a listed price are quoted after review.' : 'Indicative estimate. Final amount is confirmed in your quotation.';

    const requestNo = await nextRequestNo(tx as never);
    const [r] = await tx.insert(cateringRequests).values({
      requestNo, userId: req.user!.id, customerName: b.customerName, customerPhone: b.customerPhone, customerEmail: b.customerEmail,
      customerAddress: b.customerAddress, functionType: b.functionType, eventDate: b.eventDate, eventTime: b.eventTime, venueName: b.venueName,
      venueAddress: b.venueAddress, guestCount: b.guestCount, foodPref: b.foodPref, packageId: b.packageId ?? null,
      specialInstructions: b.specialInstructions, notes: b.notes, estimatedTotal, estimateNote,
    }).returning();
    if (b.items.length) await tx.insert(requestItems).values(b.items.map((i) => {
      const d = byId.get(i.dishId)!; return { requestId: r.id, dishId: d.id, nameTa: d.nameTa, foodType: d.foodType, quantity: i.quantity, isExtra: i.isExtra, unitPrice: d.price };
    }));
    await tx.insert(requestStatusHistory).values({ requestId: r.id, status: 'submitted', note: 'Request submitted by customer', changedBy: req.user!.id });
    await tx.insert(notifications).values({ userId: req.user!.id, title: 'Request received', body: `Your request ${requestNo} has been received. We will review it and send a quotation.`, requestId: r.id });
    // Admin-side notifications for every staff account (in-app); push/email arrive in Phase 3.
    const staff = await tx.select({ id: users.id }).from(users).where(inArray(users.role, ['super_admin', 'admin', 'booking_manager']));
    if (staff.length) await tx.insert(notifications).values(staff.map((s) => ({ userId: s.id, title: 'New catering request', body: `${requestNo} from ${b.customerName} (${b.functionType}, ${b.guestCount} guests)`, requestId: r.id })));
    await tx.insert(activityLogs).values({ userId: req.user!.id, action: 'request.create', entity: 'catering_request', entityId: requestNo });
    return { r };
  });
  if ('error' in result) return res.status(422).json({ error: result.error });
  res.status(201).json(result.r);
});

requestsRouter.get('/', async (req, res) => {
  const rows = await db.select().from(cateringRequests).where(eq(cateringRequests.userId, req.user!.id)).orderBy(desc(cateringRequests.createdAt));
  res.json(rows.map(({ internalNotes, ...r }) => r));
});

requestsRouter.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id' });
  const [r] = await db.select().from(cateringRequests).where(and(eq(cateringRequests.id, id), eq(cateringRequests.userId, req.user!.id)));
  if (!r) return res.status(404).json({ error: 'Request not found' });
  const { internalNotes, ...safe } = r;   // internal notes are never exposed to customers
  const items = await db.select().from(requestItems).where(eq(requestItems.requestId, id)).orderBy(asc(requestItems.id));
  const history = await db.select().from(requestStatusHistory).where(eq(requestStatusHistory.requestId, id)).orderBy(asc(requestStatusHistory.createdAt));
  const [pkg] = r.packageId ? await db.select({ id: packages.id, nameTa: packages.nameTa, price: packages.price, priceBasis: packages.priceBasis }).from(packages).where(eq(packages.id, r.packageId)) : [];
  // Customers only ever see versions that were sent to them (never drafts).
  const [q] = await db.select().from(quotations).where(eq(quotations.requestId, id));
  let quotation: any = null;
  if (q) {
    const vs = (await db.select().from(quotationVersions).where(eq(quotationVersions.quotationId, q.id)).orderBy(desc(quotationVersions.version))).filter((v) => v.status !== 'draft');
    const { createdBy: _c, ...cv } = (vs[0] ?? {}) as any;
    if (vs[0]) quotation = { id: q.id, quoteNo: q.quoteNo, ...cv, versionsSent: vs.length };
  }
  const [booking] = await db.select({ bookingNo: bookings.bookingNo, eventDate: bookings.eventDate, slot: bookings.slot, status: bookings.status }).from(bookings).where(eq(bookings.requestId, id));
  let pay: any = null;
  if (booking) {
    const [bk] = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.requestId, id));
    const rows = await db.select({ id: payments.id, receiptNo: payments.receiptNo, amount: payments.amount, method: payments.method, paidOn: payments.paidOn }).from(payments).where(and(eq(payments.bookingId, bk.id), eq(payments.status, 'received'))).orderBy(desc(payments.paidOn));
    const paid = rows.reduce((a, x) => a + Number(x.amount), 0); const total = Number(quotation?.grandTotal ?? 0);
    pay = { total, paid, balance: Math.round((total - paid) * 100) / 100, payments: rows };
  }
  res.json({ ...safe, items, history, package: pkg ?? null, quotation, booking: booking ?? null, paymentSummary: pay });
});

async function ownSentQuote(userId: number, id: number) {
  const [r] = await db.select().from(cateringRequests).where(and(eq(cateringRequests.id, id), eq(cateringRequests.userId, userId))); if (!r) return null;
  const [q] = await db.select().from(quotations).where(eq(quotations.requestId, id)); if (!q) return null;
  const [v] = await db.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, q.id), eq(quotationVersions.version, q.currentVersion)));
  return v && v.status !== 'draft' ? { r, q, v } : null;
}
requestsRouter.post('/:id/quotation/respond', body(z.object({ action: z.enum(['approve', 'changes']), note: z.string().trim().max(1000).optional() }).refine((b) => b.action === 'approve' || (b.note && b.note.length >= 3), { message: 'Please describe the changes you need', path: ['note'] })), async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const own = await ownSentQuote(req.user!.id, id); if (!own) return { code: 404, error: 'No quotation to respond to' };
    const { r, q, v } = own;
    if (v.status !== 'sent' || r.status !== 'quote_sent') return { code: 409, error: 'This quotation is no longer awaiting your response' };
    const approve = req.body.action === 'approve';
    await tx.update(quotationVersions).set({ status: approve ? 'approved' : 'changes_requested', respondedAt: new Date(), customerNote: req.body.note ?? null }).where(eq(quotationVersions.id, v.id));
    await tx.update(quotations).set({ status: approve ? 'approved' : 'changes_requested' }).where(eq(quotations.id, q.id));
    const st = approve ? 'quote_approved' : 'changes_requested';
    await tx.update(cateringRequests).set({ status: st, updatedAt: new Date() }).where(eq(cateringRequests.id, id));
    await tx.insert(requestStatusHistory).values({ requestId: id, status: st, note: req.body.note ?? null, changedBy: req.user!.id });
    await notifyStaff(tx, approve ? 'Quotation approved' : 'Changes requested', `${r.customerName} ${approve ? 'approved' : 'requested changes to'} ${q.quoteNo} (v${v.version}) for ${r.requestNo}.`, id);
    await logAct(tx, req.user!.id, approve ? 'quote.approve' : 'quote.changes', 'quotation', q.quoteNo, { version: v.version });
    return { ok: true, status: st };
  });
  'error' in out ? res.status(out.code!).json({ error: out.error }) : res.json(out);
});
requestsRouter.get('/:id/quotation/pdf', async (req, res) => {
  const own = await ownSentQuote(req.user!.id, Number(req.params.id)); if (!own) return res.status(404).json({ error: 'No quotation available' });
  const pdf = await renderPdf(quoteHtml(own.q, own.v, own.r, await getBusiness()));
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${own.q.quoteNo}-v${own.v.version}.pdf"` }).send(pdf);
});

export const notificationsRouter = intParams(Router());
notificationsRouter.use(requireAuth);
notificationsRouter.get('/', async (req, res) => {
  res.json(await db.select().from(notifications).where(eq(notifications.userId, req.user!.id)).orderBy(desc(notifications.createdAt)).limit(100));
});
notificationsRouter.post('/push-token', body(z.object({ token: z.string().min(20).max(200).regex(/^(Expo|Exponent)PushToken\[.+\]$/), platform: z.enum(['android', 'ios', 'web']) })), async (req, res) => {
  await db.execute(sql`insert into push_tokens (user_id, token, platform) values (${req.user!.id}, ${req.body.token}, ${req.body.platform}) on conflict (token) do update set user_id = ${req.user!.id}`); res.json({ ok: true });
});
notificationsRouter.post('/read-all', async (req, res) => { await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, req.user!.id), sql`${notifications.readAt} is null`)); res.json({ ok: true }); });
notificationsRouter.post('/:id/read', async (req, res) => {
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, Number(req.params.id)), eq(notifications.userId, req.user!.id)));
  res.json({ ok: true });
});

requestsRouter.get('/:id/payments/:pid/receipt', async (req, res) => {
  const { rows } = await (await import('../db/client.js')).pool.query(`select p.id from payments p join bookings b on b.id=p.booking_id join catering_requests r on r.id=b.request_id where p.id=$1 and r.id=$2 and r.user_id=$3 and p.status='received'`, [Number(req.params.pid), Number(req.params.id), req.user!.id]);
  if (!rows.length) return res.status(404).json({ error: 'Receipt not found' });
  const [p] = await db.select().from(payments).where(eq(payments.id, rows[0].id));
  const [b] = await db.select().from(bookings).where(eq(bookings.id, p.bookingId)); const [r] = await db.select().from(cateringRequests).where(eq(cateringRequests.id, b.requestId));
  const [v] = await db.select().from(quotationVersions).where(eq(quotationVersions.id, b.quotationVersionId!));
  const all = await db.select({ a: payments.amount }).from(payments).where(and(eq(payments.bookingId, b.id), eq(payments.status, 'received')));
  const pdf = await renderPdf(receiptHtml(p, b, r, { grandTotal: Number(v.grandTotal), paid: all.reduce((a, x) => a + Number(x.a), 0) }, await getBusiness()));
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${p.receiptNo}.pdf"` }).send(pdf);
});
