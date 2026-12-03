import { config } from '../config.js';
import { b64, esc, inr, dt, fontCss, headerCss, docHeader, docFooter } from './pdfCommon.js';
import { defaults, type Business } from './business.js';

export function receiptHtml(p: any, b: any, r: any, totals: { grandTotal: number; paid: number }, biz: Business = defaults()) {
  const void_ = p.status === 'void';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCss()}
body{font-family:Poppins,sans-serif;font-size:12px;color:#2b2420;margin:0;position:relative}
${headerCss}
h1{margin:0;font-size:22px;color:#7a1f1f;letter-spacing:1px}.sm{color:#6b5f55;font-size:10px}
.amt{margin:22px 0;padding:18px;border:2px solid #b8860b;border-radius:10px;text-align:center;background:#fffaf0}.amt b{font-size:30px;color:#145a32}
table{width:100%;border-collapse:collapse}td{padding:7px 4px;border-bottom:1px solid #eee}td:first-child{color:#6b5f55;width:38%}
.void{position:absolute;top:240px;left:60px;font-size:96px;color:rgba(179,38,30,.25);transform:rotate(-20deg);font-weight:600}
.wm{position:fixed;bottom:0;left:0;right:0;text-align:center;color:#8a7d70;font-size:9px}
</style></head><body>${void_ ? '<div class="void">VOID</div>' : ''}
${docHeader(biz, 'PAYMENT RECEIPT', `<div>${esc(p.receiptNo)}</div><div class="sm">${dt(p.paidOn)}</div>`)}
<div class="amt"><div class="sm">AMOUNT RECEIVED</div><b>${inr(p.amount)}</b></div>
<table>
<tr><td>Received from</td><td>${esc(r.customerName)} (${esc(r.customerPhone)})</td></tr>
<tr><td>Booking</td><td>${esc(b.bookingNo)} • ${esc(String(r.functionType).replace(/_/g, ' '))} • ${dt(b.eventDate)} (${esc(b.slot)})</td></tr>
<tr><td>Payment method</td><td>${esc(String(p.method).replace(/_/g, ' '))}${p.reference ? ' • Ref ' + esc(p.reference) : ''}</td></tr>
<tr><td>Quotation total</td><td>${inr(totals.grandTotal)}</td></tr>
<tr><td>Paid to date</td><td>${inr(totals.paid)}</td></tr>
<tr><td><b>Balance due</b></td><td><b>${inr(Math.max(0, totals.grandTotal - totals.paid))}</b></td></tr>
${p.note ? `<tr><td>Note</td><td>${esc(p.note)}</td></tr>` : ''}${void_ ? `<tr><td>Voided</td><td>${esc(p.voidReason)}</td></tr>` : ''}
</table><p class="sm" style="margin-top:30px">This is a computer-generated receipt.</p>
${docFooter(biz)}</body></html>`;
}
