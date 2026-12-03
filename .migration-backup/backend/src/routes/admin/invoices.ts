import { Router } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { users, bookings } from '../../db/schema.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';
import { intParams, body } from '../../lib/validate.js';
import { logAct } from '../../lib/notify.js';
import { invoiceForBooking } from '../../lib/invoicePdf.js';
import { getBusiness, saveBusiness, BUSINESS_KEYS } from '../../lib/business.js';
import { signLink } from '../download.js';
import { sendMail, channels } from '../../lib/dispatch.js';

export const adminInvoices = intParams(Router());
adminInvoices.use(requireAuth, requireStaff);
const waNumber = (p: string) => { const d = String(p).replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; };
const money = (n: number) => '₹' + Number(n).toLocaleString('en-IN');
const NOT_READY = 'The invoice is available once the event is marked completed.';

/* ── Business profile: the header printed on quotations, invoices and receipts ── */
adminInvoices.get('/settings/business', requirePerm('calendar.view'), async (_q, res) => res.json(await getBusiness()));
adminInvoices.put('/settings/business', requirePerm('settings.manage'), body(z.object(Object.fromEntries(BUSINESS_KEYS.map((k) => [k, z.string().max(k.endsWith('Notes') || k.endsWith('Terms') || k.endsWith('Footer') ? 600 : 160).optional()]))).strict()), async (req, res) => {
  if (req.body.name !== undefined && req.body.name.trim().length < 2) return res.status(422).json({ error: 'Business name is required' });
  if (req.body.email && !/^\S+@\S+\.\S+$/.test(req.body.email.trim())) return res.status(422).json({ error: 'Enter a valid business e-mail' });
  const out = await saveBusiness(req.body); await logAct(db, req.user!.id, 'settings.business', 'settings', 'business'); res.json(out);
});

/* ── Invoice for a completed booking ── */
adminInvoices.get('/bookings/:id/invoice', requirePerm('payments.view'), async (req, res) => {
  const inv = await invoiceForBooking(Number(req.params.id)); if (!inv) return res.status(409).json({ error: NOT_READY });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${inv.name}"` }).send(await inv.pdf());
});
adminInvoices.get('/bookings/:id/invoice/share', requirePerm('payments.view'), async (req, res) => {
  const inv = await invoiceForBooking(Number(req.params.id)); if (!inv) return res.status(409).json({ error: NOT_READY });
  const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, inv.r.userId));
  const url = signLink({ k: 'invoice', rid: inv.r.id, bid: inv.b.id, uid: inv.r.userId }, '7d');
  const message = `Dear ${inv.r.customerName}, thank you for choosing ${inv.biz.name}! Your invoice ${inv.no} for ${inv.r.functionType.replace(/_/g, ' ')} on ${String(inv.b.eventDate).slice(0, 10)} is ready. Total ${money(inv.total)}, received ${money(inv.paid)}, ${inv.balance > 0 ? `balance due ${money(inv.balance)}` : 'fully paid'}. View / download the PDF (valid 7 days): ${url}`;
  res.json({ url, message, invoiceNo: inv.no, total: inv.total, paid: inv.paid, balance: inv.balance, whatsapp: `https://wa.me/${waNumber(inv.r.customerPhone)}?text=${encodeURIComponent(message)}`, sms: `sms:${inv.r.customerPhone}?body=${encodeURIComponent(message)}`, email: u?.email ?? null, emailConfigured: channels.email, validDays: 7 });
});
adminInvoices.post('/bookings/:id/invoice/email', requirePerm('bookings.manage'), async (req, res) => {
  const inv = await invoiceForBooking(Number(req.params.id)); if (!inv) return res.status(409).json({ error: NOT_READY });
  const [u] = await db.select({ email: users.email, id: users.id }).from(users).where(eq(users.id, inv.r.userId)); const to = (req.body?.to as string | undefined)?.trim() || u?.email;
  if (!to || !/^\S+@\S+\.\S+$/.test(to)) return res.status(422).json({ error: 'This customer has no e-mail address. Enter one to send the PDF.' });
  const out = await sendMail(u?.id ?? null, to, `Invoice ${inv.no} — ${inv.biz.name}`, `Dear ${inv.r.customerName},\n\nThank you for choosing ${inv.biz.name}. Please find your invoice ${inv.no} attached.\nTotal: ${money(inv.total)} • Received: ${money(inv.paid)} • ${inv.balance > 0 ? `Balance due: ${money(inv.balance)}` : 'Fully paid'}.\n\nWarm regards,\n${inv.biz.name}`, { filename: inv.name, content: await inv.pdf() });
  if (!out.sent) return res.status(out.reason.startsWith('E-mail is not') ? 503 : 502).json({ error: out.reason });
  await logAct(db, req.user!.id, 'invoice.email', 'booking', inv.b.bookingNo, { to }); res.json({ ok: true, to });
});
void bookings;
