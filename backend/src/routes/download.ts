import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { and, eq } from 'drizzle-orm';
import { db, pool } from '../db/client.js';
import { cateringRequests, quotations, quotationVersions, bookings, payments } from '../db/schema.js';
import { config } from '../config.js';
import { requireAuth } from '../lib/auth.js';
import { quoteHtml, renderPdf } from '../lib/quotePdf.js';
import { receiptHtml } from '../lib/receiptPdf.js';

// Short-lived signed links so a phone's browser / PDF viewer can open a customer's own PDF (it cannot send an Authorization header).
import { intParams } from '../lib/validate.js';
import { invoiceForBooking } from '../lib/invoicePdf.js';
import { getBusiness } from '../lib/business.js';
export const linkRouter = intParams(Router());   // mounted under /requests (authenticated)
export const dlRouter = Router();     // mounted at /dl (token only)
export const signLink = (p: object, expiresIn: string | number = '5m') => `${config.publicUrl}/dl/${jwt.sign({ ...p, aud: 'pdf' }, config.jwtSecret, { expiresIn } as jwt.SignOptions)}`;
const sign = (p: object) => signLink(p);

linkRouter.post('/:id/quotation/pdf-link', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const { rows } = await pool.query(`select 1 from quotations q join quotation_versions v on v.quotation_id=q.id and v.version=q.current_version join catering_requests r on r.id=q.request_id where r.id=$1 and r.user_id=$2 and v.status <> 'draft'`, [id, req.user!.id]);
  if (!rows.length) return res.status(404).json({ error: 'No quotation available' });
  res.json({ url: signLink({ k: 'quote', rid: id, uid: req.user!.id }, req.query.share ? '24h' : '5m') });
});
linkRouter.post('/:id/invoice-link', requireAuth, async (req, res) => {
  const { rows } = await pool.query(`select b.id from bookings b join catering_requests r on r.id=b.request_id where r.id=$1 and r.user_id=$2 and b.status='completed'`, [Number(req.params.id), req.user!.id]);
  if (!rows.length) return res.status(404).json({ error: 'Your invoice is available once the event is completed.' });
  res.json({ url: signLink({ k: 'invoice', rid: Number(req.params.id), bid: rows[0].id, uid: req.user!.id }, req.query.share ? '24h' : '5m') });
});
linkRouter.post('/:id/payments/:pid/receipt-link', requireAuth, async (req, res) => {
  const { rows } = await pool.query(`select 1 from payments p join bookings b on b.id=p.booking_id join catering_requests r on r.id=b.request_id where p.id=$1 and r.id=$2 and r.user_id=$3 and p.status='received'`, [Number(req.params.pid), Number(req.params.id), req.user!.id]);
  if (!rows.length) return res.status(404).json({ error: 'Receipt not found' });
  res.json({ url: sign({ k: 'receipt', rid: Number(req.params.id), pid: Number(req.params.pid), uid: req.user!.id }) });
});

dlRouter.get('/:token', async (req, res) => {
  let t: any; try { t = jwt.verify(String(req.params.token), config.jwtSecret, { audience: 'pdf' }); } catch { return res.status(410).json({ error: 'This link has expired. Please open it again from the app.' }); }
  const [r] = await db.select().from(cateringRequests).where(and(eq(cateringRequests.id, t.rid), eq(cateringRequests.userId, t.uid))); if (!r) return res.status(404).json({ error: 'Not found' });
  let pdf: Buffer, name: string;
  if (t.k === 'quote') {
    const [q] = await db.select().from(quotations).where(eq(quotations.requestId, r.id)); if (!q) return res.status(404).json({ error: 'Not found' });
    const [v] = await db.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, q.id), eq(quotationVersions.version, q.currentVersion))); if (!v || v.status === 'draft') return res.status(404).json({ error: 'Not found' });
    pdf = await renderPdf(quoteHtml(q, v, r, await getBusiness())); name = `${q.quoteNo}-v${v.version}`;
  } else if (t.k === 'invoice') {
    const inv = await invoiceForBooking(Number(t.bid)); if (!inv || inv.r.id !== r.id) return res.status(404).json({ error: 'Invoice not available' });
    pdf = await inv.pdf(); name = inv.no;
  } else {
    const [p] = await db.select().from(payments).where(and(eq(payments.id, t.pid), eq(payments.status, 'received'))); if (!p) return res.status(404).json({ error: 'Not found' });
    const [b] = await db.select().from(bookings).where(and(eq(bookings.id, p.bookingId), eq(bookings.requestId, r.id))); if (!b) return res.status(404).json({ error: 'Not found' });
    const [v] = await db.select().from(quotationVersions).where(eq(quotationVersions.id, b.quotationVersionId!));
    const all = await db.select({ a: payments.amount }).from(payments).where(and(eq(payments.bookingId, b.id), eq(payments.status, 'received')));
    pdf = await renderPdf(receiptHtml(p, b, r, { grandTotal: Number(v.grandTotal), paid: all.reduce((s, x) => s + Number(x.a), 0) }, await getBusiness())); name = p.receiptNo;
  }
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${name}.pdf"`, 'Cache-Control': 'private, no-store' }).send(pdf);
});
