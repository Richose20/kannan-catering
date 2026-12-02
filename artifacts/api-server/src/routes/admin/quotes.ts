import { Router } from 'express';
import { and, asc, eq, desc } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { cateringRequests, requestItems, quotations, quotationVersions, packages, requestStatusHistory } from '../../db/schema.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';
import { intParams, body } from '../../lib/validate.js';
import { quoteInput, calcQuote } from '../../lib/quoteCalc.js';
import { nextNo } from '../../lib/numbers.js';
import { notifyUser, logAct } from '../../lib/notify.js';
import { quoteHtml, renderPdf, quotationPdfForRequest } from '../../lib/quotePdf.js';
import { signLink } from '../download.js';
import { sendMail, channels } from '../../lib/dispatch.js';
import { config } from '../../config.js';
import { users } from '../../db/schema.js';
import { getBusiness } from '../../lib/business.js';

export const adminQuotes = intParams(Router());
adminQuotes.use(requireAuth, requireStaff);
const Q = requirePerm('quotes.manage');

const money = (c: ReturnType<typeof calcQuote>) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, String(v)])) as Record<keyof typeof c, string>;
async function snapshot(tx: any, requestId: number) {
  const items = await tx.select().from(requestItems).where(eq(requestItems.requestId, requestId)).orderBy(asc(requestItems.id));
  return items.map((i: any) => ({ nameTa: i.nameTa, quantity: i.quantity, foodType: i.foodType }));
}
const vals = (q: z.infer<typeof quoteInput>) => ({
  pricingMode: q.pricingMode, rate: String(q.rate), guests: q.guests, additionalCharges: q.additionalCharges, ...money(calcQuote(q)),
  serviceType: q.serviceType, serviceValue: String(q.serviceValue), discountType: q.discountType, discountValue: String(q.discountValue),
  advanceType: q.advanceType, advanceValue: String(q.advanceValue), notes: q.notes ?? null, terms: q.terms ?? null, validUntil: q.validUntil ?? null,
});
const DEFAULT_TERMS = 'Advance is required to confirm the booking. Menu and rates are valid until the date shown. Final guest count to be confirmed 3 days before the event.';

// Create v1 draft prefilled from the request.
adminQuotes.post('/requests/:id/quotation', Q, async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [r] = await tx.select().from(cateringRequests).where(eq(cateringRequests.id, id)); if (!r) return { code: 404, error: 'Request not found' };
    if (['confirmed', 'completed', 'cancelled'].includes(r.status)) return { code: 409, error: 'This request is closed' };
    const [ex] = await tx.select().from(quotations).where(eq(quotations.requestId, id)); if (ex) return { code: 409, error: 'A quotation already exists for this request' };
    const [pkg] = r.packageId ? await tx.select().from(packages).where(eq(packages.id, r.packageId)) : [];
    const fixed = pkg?.priceBasis === 'fixed';
    const input = quoteInput.parse({ pricingMode: pkg ? (fixed ? 'fixed_package' : 'per_plate') : 'custom', rate: pkg?.price ? Number(pkg.price) : 0, guests: r.guestCount, terms: DEFAULT_TERMS, advanceType: 'percent', advanceValue: 50 });
    const [q] = await tx.insert(quotations).values({ quoteNo: await nextNo(tx, 'QT'), requestId: id, createdBy: req.user!.id }).returning();
    const [v] = await tx.insert(quotationVersions).values({ quotationId: q.id, version: 1, ...vals(input), menuSnapshot: await snapshot(tx, id), packageLabel: pkg?.nameTa ?? null, createdBy: req.user!.id }).returning();
    if (r.status === 'submitted') { await tx.update(cateringRequests).set({ status: 'under_review', updatedAt: new Date() }).where(eq(cateringRequests.id, id)); await tx.insert(requestStatusHistory).values({ requestId: id, status: 'under_review', changedBy: req.user!.id }); }
    await logAct(tx, req.user!.id, 'quote.create', 'quotation', q.quoteNo);
    return { q, v };
  });
  if ('error' in out) return res.status(out.code!).json({ error: out.error });
  res.status(201).json(out);
});

adminQuotes.get('/quotations/:id', Q, async (req, res) => {
  const [q] = await db.select().from(quotations).where(eq(quotations.id, Number(req.params.id))); if (!q) return res.status(404).json({ error: 'Not found' });
  res.json({ ...q, versions: await db.select().from(quotationVersions).where(eq(quotationVersions.quotationId, q.id)).orderBy(asc(quotationVersions.version)) });
});

// Edit the current draft only. Sent versions are frozen.
adminQuotes.put('/quotations/:id/draft', Q, body(quoteInput), async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [q] = await tx.select().from(quotations).where(eq(quotations.id, id)); if (!q) return { code: 404, error: 'Not found' };
    const [v] = await tx.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, id), eq(quotationVersions.version, q.currentVersion)));
    if (v.status !== 'draft') return { code: 409, error: 'This version was already sent and cannot be edited. Create a revision.' };
    const [u] = await tx.update(quotationVersions).set({ ...vals(req.body), menuSnapshot: await snapshot(tx, q.requestId) }).where(eq(quotationVersions.id, v.id)).returning();
    await logAct(tx, req.user!.id, 'quote.edit', 'quotation', q.quoteNo, { version: v.version });
    return { v: u };
  });
  if ('error' in out) return res.status(out.code!).json({ error: out.error });
  res.json(out.v);
});

adminQuotes.post('/quotations/:id/send', Q, async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [q] = await tx.select().from(quotations).where(eq(quotations.id, id)); if (!q) return { code: 404, error: 'Not found' };
    const [v] = await tx.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, id), eq(quotationVersions.version, q.currentVersion)));
    if (v.status !== 'draft') return { code: 409, error: 'Already sent' };
    if (Number(v.grandTotal) <= 0) return { code: 422, error: 'Quotation total must be greater than zero before sending' };
    const [r] = await tx.select().from(cateringRequests).where(eq(cateringRequests.id, q.requestId));
    if (['confirmed', 'completed', 'cancelled'].includes(r.status)) return { code: 409, error: 'This request is closed' };
    const [u] = await tx.update(quotationVersions).set({ status: 'sent', sentAt: new Date() }).where(eq(quotationVersions.id, v.id)).returning();
    await tx.update(quotations).set({ status: 'sent' }).where(eq(quotations.id, id));
    await tx.update(cateringRequests).set({ status: 'quote_sent', updatedAt: new Date() }).where(eq(cateringRequests.id, r.id));
    await tx.insert(requestStatusHistory).values({ requestId: r.id, status: 'quote_sent', note: `Quotation ${q.quoteNo} v${v.version}`, changedBy: req.user!.id });
    await notifyUser(tx, r.userId, 'Your quotation is ready', `Quotation ${q.quoteNo} (v${v.version}) for ${r.requestNo} is ready to review.`, r.id);
    await logAct(tx, req.user!.id, 'quote.send', 'quotation', q.quoteNo, { version: v.version });
    return { v: u };
  });
  if ('error' in out) return res.status(out.code!).json({ error: out.error });
  res.json(out.v);
});

// New draft version cloned from the latest one (after sent / changes requested).
adminQuotes.post('/quotations/:id/revise', Q, async (req, res) => {
  const id = Number(req.params.id);
  const out = await db.transaction(async (tx) => {
    const [q] = await tx.select().from(quotations).where(eq(quotations.id, id)); if (!q) return { code: 404, error: 'Not found' };
    const [cur] = await tx.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, id), eq(quotationVersions.version, q.currentVersion)));
    if (cur.status === 'draft') return { code: 409, error: 'The current version is still a draft' };
    if (cur.status === 'approved') return { code: 409, error: 'An approved quotation cannot be revised' };
    const [r] = await tx.select().from(cateringRequests).where(eq(cateringRequests.id, q.requestId));
    if (['confirmed', 'completed', 'cancelled'].includes(r.status)) return { code: 409, error: 'This request is closed' };
    const { id: _i, createdAt: _c, sentAt: _s, respondedAt: _r, customerNote: _n, ...rest } = cur;
    const [v] = await tx.insert(quotationVersions).values({ ...rest, version: cur.version + 1, status: 'draft', menuSnapshot: await snapshot(tx, q.requestId), createdBy: req.user!.id }).returning();
    await tx.update(quotations).set({ currentVersion: v.version, status: 'draft' }).where(eq(quotations.id, id));
    await logAct(tx, req.user!.id, 'quote.revise', 'quotation', q.quoteNo, { version: v.version });
    return { v };
  });
  if ('error' in out) return res.status(out.code!).json({ error: out.error });
  res.status(201).json(out.v);
});

adminQuotes.get('/quotations/:id/pdf', Q, async (req, res) => {
  const [q] = await db.select().from(quotations).where(eq(quotations.id, Number(req.params.id))); if (!q) return res.status(404).json({ error: 'Not found' });
  const ver = Number(req.query.version ?? q.currentVersion);
  const [v] = await db.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, q.id), eq(quotationVersions.version, ver))); if (!v) return res.status(404).json({ error: 'Version not found' });
  const [r] = await db.select().from(cateringRequests).where(eq(cateringRequests.id, q.requestId));
  const pdf = await renderPdf(quoteHtml(q, v, r, await getBusiness()));
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${q.quoteNo}-v${v.version}.pdf"` }).send(pdf);
});

/** Ways to get a sent quotation to the customer outside the app: a 7-day PDF link, a ready-made WhatsApp message, and e-mail with the PDF attached. */
const waNumber = (p: string) => { const d = String(p).replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; };
adminQuotes.get('/quotations/:id/share', Q, async (req, res) => {
  const [q] = await db.select().from(quotations).where(eq(quotations.id, Number(req.params.id))); if (!q) return res.status(404).json({ error: 'Not found' });
  const [r] = await db.select().from(cateringRequests).where(eq(cateringRequests.id, q.requestId));
  const [v] = await db.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, q.id), eq(quotationVersions.version, q.currentVersion)));
  if (!v || v.status === 'draft') return res.status(409).json({ error: 'Send the quotation to the customer first, then share it.' });
  const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, r.userId));
  const url = signLink({ k: 'quote', rid: r.id, uid: r.userId }, '7d');
  const message = `Dear ${r.customerName}, your catering quotation ${q.quoteNo} (v${v.version}) from ${(await getBusiness()).name} for ${r.guestCount} guests is ready. Total ₹${Number(v.grandTotal).toLocaleString('en-IN')}. View / download the PDF (valid 7 days): ${url}\nPlease approve it in the app.`;
  res.json({ url, message, whatsapp: `https://wa.me/${waNumber(r.customerPhone)}?text=${encodeURIComponent(message)}`, sms: `sms:${r.customerPhone}?body=${encodeURIComponent(message)}`, email: u?.email ?? null, emailConfigured: channels.email, validDays: 7 });
});
adminQuotes.post('/quotations/:id/email', Q, async (req, res) => {
  const [q] = await db.select().from(quotations).where(eq(quotations.id, Number(req.params.id))); if (!q) return res.status(404).json({ error: 'Not found' });
  const f = await quotationPdfForRequest(q.requestId); if (!f) return res.status(409).json({ error: 'Send the quotation to the customer first, then e-mail it.' });
  const [u] = await db.select({ email: users.email, id: users.id }).from(users).where(eq(users.id, f.r.userId)); const to = (req.body?.to as string | undefined)?.trim() || u?.email;
  if (!to || !/^\S+@\S+\.\S+$/.test(to)) return res.status(422).json({ error: 'This customer has no e-mail address. Enter one to send the PDF.' });
  const out = await sendMail(u?.id ?? null, to, `Quotation ${q.quoteNo} — ${(await getBusiness()).name}`, `Dear ${f.r.customerName},\n\nPlease find your catering quotation ${q.quoteNo} (v${f.v.version}) attached. Total: ₹${Number(f.v.grandTotal).toLocaleString('en-IN')}.\nYou can approve it, or request changes, in the ${(await getBusiness()).name} app.\n\nThank you,\n${(await getBusiness()).name}`, { filename: f.name, content: f.pdf });
  if (!out.sent) return res.status(out.reason.startsWith('E-mail is not') ? 503 : 502).json({ error: out.reason });
  await logAct(db, req.user!.id, 'quote.email', 'quotation', q.quoteNo, { to }); res.json({ ok: true, to });
});
