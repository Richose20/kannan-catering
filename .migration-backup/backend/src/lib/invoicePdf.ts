import { and, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { bookings, cateringRequests, payments, quotationVersions } from '../db/schema.js';
import { b64, esc, inr, dt, fontCss, headerCss, docHeader, docFooter } from './pdfCommon.js';
import { getBusiness, type Business } from './business.js';
import { renderPdf } from './quotePdf.js';

export const invoiceNo = (bookingNo: string) => bookingNo.includes('-BK-') ? bookingNo.replace('-BK-', '-INV-') : 'INV-' + bookingNo;

export function invoiceHtml(b: any, r: any, v: any, pays: any[], biz: Business, issued: Date) {
  const total = Number(v.grandTotal), paid = pays.reduce((s, p) => s + Number(p.amount), 0), balance = Math.max(0, total - paid);
  const menu = (v.menuSnapshot as any[]) ?? []; const extras = (v.additionalCharges as any[]) ?? [];
  const basis = ({ per_plate: `${inr(v.rate)} × ${v.guests} plates`, per_guest: `${inr(v.rate)} × ${v.guests} guests`, fixed_package: 'Fixed package price', custom: 'Custom menu price' } as any)[v.pricingMode] ?? '';
  const line = (l: string, a: string, cls = '') => `<tr class="${cls}"><td>${l}</td><td class="r">${a}</td></tr>`;
  const bank = [biz.bankName && ['Bank', biz.bankName], biz.accountName && ['Account name', biz.accountName], biz.accountNo && ['Account no.', biz.accountNo], biz.ifsc && ['IFSC', biz.ifsc], biz.upi && ['UPI', biz.upi]].filter(Boolean) as string[][];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCss()}
*{box-sizing:border-box}body{font-family:Poppins,Tamil,sans-serif;font-size:11px;color:#2b2420;margin:0;position:relative}.ta{font-family:Tamil,Poppins,sans-serif}
${headerCss}
.top h1{margin:0;font-size:22px;color:#145a32;letter-spacing:1px}.sm{color:#6b5f55;font-size:10px}
.box{display:flex;gap:14px;margin:14px 0}.box>div{flex:1;border:1px solid #e6d9bd;border-radius:8px;padding:10px;background:#fffaf0}
h3{margin:0 0 6px;font-size:11px;color:#7a1f1f;text-transform:uppercase;letter-spacing:.8px}
table{width:100%;border-collapse:collapse}th{background:#145a32;color:#fff;text-align:left;font-weight:600;padding:6px}th.r{text-align:right}td{padding:5px 6px;border-bottom:1px solid #eee}.r{text-align:right}
.g td{font-weight:600;font-size:13px;color:#145a32;border-top:2px solid #b8860b;border-bottom:none}.due td{font-weight:600;font-size:13px;color:#7a1f1f}
.menu{columns:2;column-gap:20px}.menu div{break-inside:avoid;padding:1px 0}.veg{color:#1a7f37}.nv{color:#b42318}
.stamp{position:absolute;right:30px;top:215px;transform:rotate(-12deg);border:3px solid #1a7f37;color:#1a7f37;border-radius:8px;padding:2px 14px;font-size:24px;font-weight:600;letter-spacing:3px;opacity:.8}
.pay{display:flex;gap:14px;margin-top:14px}.pay>div{flex:1}.kv td{border:0;padding:2px 4px}.kv td:first-child{color:#6b5f55;width:34%}
.wm{position:fixed;bottom:0;left:0;right:0;text-align:center;color:#8a7d70;font-size:9px}
</style></head><body>
${docHeader(biz, 'INVOICE', `<div>${esc(invoiceNo(b.bookingNo))}</div><div class="sm">Date: ${dt(issued)}</div><div class="sm">Booking ${esc(b.bookingNo)}</div>`)}
${balance <= 0 ? '<div class="stamp">PAID</div>' : ''}
<div class="box"><div><h3>Bill to</h3><b>${esc(r.customerName)}</b><br>${esc(r.customerPhone)}${r.customerEmail ? '<br>' + esc(r.customerEmail) : ''}</div>
<div><h3>Event</h3>${esc(String(r.functionType).replace(/_/g, ' '))} • ${dt(b.eventDate)}<br>${esc(r.eventTime)}<br>${esc(r.venueName)}${r.venueCity ? ', ' + esc(r.venueCity) : ''}<br>Guests: ${v.guests}</div></div>
${menu.length ? `<h3>Menu served</h3><div class="menu ta">${menu.map((m) => `<div><span class="${m.foodType === 'veg' ? 'veg' : 'nv'}">●</span> ${esc(m.nameTa)}${m.quantity > 1 ? ' × ' + m.quantity : ''}</div>`).join('')}</div>` : ''}
<h3 style="margin-top:14px">Charges</h3><table><thead><tr><th>Description</th><th class="r">Amount</th></tr></thead><tbody>
${line(`Catering — ${esc(String(r.functionType).replace(/_/g, ' '))} (${basis})`, inr(v.menuAmount))}
${extras.map((e) => line(esc(e.description), inr(e.amount))).join('')}
${line('Subtotal', inr(v.subtotal))}
${Number(v.serviceAmount) ? line(`Service charge${v.serviceType === 'percent' ? ` (${Number(v.serviceValue)}%)` : ''}`, inr(v.serviceAmount)) : ''}
${Number(v.discountAmount) ? line(`Discount${v.discountType === 'percent' ? ` (${Number(v.discountValue)}%)` : ''}`, '− ' + inr(v.discountAmount)) : ''}
${line('Invoice total', inr(total), 'g')}</tbody></table>
<h3 style="margin-top:14px">Payments received</h3>
${pays.length ? `<table><tbody>${pays.map((p) => line(`${dt(p.paidOn)} • ${esc(String(p.method).replace(/_/g, ' '))}${p.reference ? ' • Ref ' + esc(p.reference) : ''} • ${esc(p.receiptNo)}`, inr(p.amount))).join('')}${line('Total received', inr(paid))}${line(balance > 0 ? 'Balance due' : 'Balance', inr(balance), 'due')}</tbody></table>` : `<p class="sm">No payments recorded yet.</p><table><tbody>${line('Balance due', inr(balance), 'due')}</tbody></table>`}
<div class="pay">${bank.length && balance > 0 ? `<div><h3>Pay by bank / UPI</h3><table class="kv">${bank.map(([k, val]) => `<tr><td>${k}</td><td>${esc(val)}</td></tr>`).join('')}</table></div>` : ''}
<div>${biz.invoiceNotes ? `<h3>Notes</h3><p style="margin:0 0 6px;white-space:pre-wrap">${esc(biz.invoiceNotes)}</p>` : ''}${biz.invoiceTerms ? `<h3>Terms</h3><p style="margin:0;white-space:pre-wrap">${esc(biz.invoiceTerms)}</p>` : ''}</div></div>
<p class="sm" style="margin-top:18px">This is a computer-generated invoice.</p>${docFooter(biz)}</body></html>`;
}

/** Invoice for a completed booking (or null when it does not exist / is not completed yet). */
export async function invoiceForBooking(bookingId: number) {
  const [b] = await db.select().from(bookings).where(eq(bookings.id, bookingId)); if (!b || b.status !== 'completed' || !b.quotationVersionId) return null;
  const [r] = await db.select().from(cateringRequests).where(eq(cateringRequests.id, b.requestId));
  const [v] = await db.select().from(quotationVersions).where(eq(quotationVersions.id, b.quotationVersionId));
  const pays = await db.select().from(payments).where(and(eq(payments.bookingId, b.id), eq(payments.status, 'received')));
  const biz = await getBusiness(); const no = invoiceNo(b.bookingNo);
  const paid = pays.reduce((s, p) => s + Number(p.amount), 0);
  return { b, r, v, pays, biz, no, total: Number(v.grandTotal), paid, balance: Math.max(0, Number(v.grandTotal) - paid), name: `${no}.pdf`,
    pdf: async () => renderPdf(invoiceHtml(b, r, v, pays.sort((x, y) => String(x.paidOn).localeCompare(String(y.paidOn))), biz, new Date())) };
}
