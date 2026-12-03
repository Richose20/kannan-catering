import { chromium } from 'playwright-core';
import { config } from '../config.js';

import { b64, esc, inr, dt, fontCss, headerCss, docHeader, docFooter } from './pdfCommon.js';
import { getBusiness, defaults, type Business } from './business.js';

export function quoteHtml(q: any, v: any, r: any, biz: Business = defaults()) {
  const menu = (v.menuSnapshot as any[]) ?? [];
  const extras = (v.additionalCharges as any[]) ?? [];
  const basis = { per_plate: `${inr(v.rate)} × ${v.guests} plates`, per_guest: `${inr(v.rate)} × ${v.guests} guests`, fixed_package: 'Fixed package price', custom: 'Custom menu price' }[v.pricingMode as string];
  const row = (l: string, a: unknown, strong = false) => `<tr class="${strong ? 'g' : ''}"><td>${l}</td><td class="r">${a}</td></tr>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCss()}
*{box-sizing:border-box}body{font-family:Poppins,Tamil,sans-serif;font-size:11px;color:#2b2420;margin:0}
.ta{font-family:Tamil,Poppins,sans-serif}
${headerCss}
.top h1{margin:0;font-size:20px;color:#7a1f1f;letter-spacing:1px}
.sm{color:#6b5f55;font-size:10px}
.box{display:flex;gap:14px;margin:14px 0}.box>div{flex:1;border:1px solid #e6d9bd;border-radius:8px;padding:10px;background:#fffaf0}
h3{margin:0 0 6px;font-size:11px;color:#7a1f1f;text-transform:uppercase;letter-spacing:.8px}
table{width:100%;border-collapse:collapse}td{padding:5px 6px;border-bottom:1px solid #eee}.r{text-align:right}
.g td{font-weight:600;font-size:13px;color:#7a1f1f;border-top:2px solid #b8860b;border-bottom:none}
.menu{columns:2;column-gap:20px;font-size:11px}.menu div{break-inside:avoid;padding:2px 0}
.veg{color:#1a7f37}.nv{color:#b42318}
.foot{margin-top:16px;border-top:1px solid #e6d9bd;padding-top:8px}.foot p{margin:3px 0;white-space:pre-wrap}
.wm{position:fixed;bottom:0;left:0;right:0;text-align:center;color:#8a7d70;font-size:9px}
</style></head><body>
${docHeader(biz, 'QUOTATION', `<div>${esc(q.quoteNo)} &nbsp;•&nbsp; Version ${v.version}</div><div class="sm">${v.sentAt ? 'Issued ' + dt(v.sentAt) : 'DRAFT — not yet sent'}${v.validUntil ? ' • Valid until ' + dt(v.validUntil) : ''}</div>`)}
<div class="box"><div><h3>Customer</h3><b>${esc(r.customerName)}</b><br>${esc(r.customerPhone)}${r.customerEmail ? '<br>' + esc(r.customerEmail) : ''}</div>
<div><h3>Event</h3>${esc(String(r.functionType).replace(/_/g, ' '))} • ${dt(r.eventDate)}<br>${esc(r.eventTime)}<br>${esc(r.venueName)}${r.venueCity ? ', ' + esc(r.venueCity) : ''}<br>Guests: ${v.guests}</div>
<div><h3>Reference</h3>Request ${esc(r.requestNo)}<br>${v.packageLabel ? `<span class="ta">${esc(v.packageLabel)}</span>` : ''}</div></div>
<h3>Menu</h3><div class="menu ta">${menu.map((m) => `<div><span class="${m.foodType === 'veg' ? 'veg' : 'nv'}">●</span> ${esc(m.nameTa)}${m.quantity > 1 ? ' × ' + m.quantity : ''}</div>`).join('') || '<div>As agreed</div>'}</div>
<h3 style="margin-top:14px">Pricing</h3><table>
${row(`Menu — ${basis}`, inr(v.menuAmount))}
${extras.map((e) => row(esc(e.description), inr(e.amount))).join('')}
${row('Subtotal', inr(v.subtotal))}
${Number(v.serviceAmount) ? row(`Service charge${v.serviceType === 'percent' ? ` (${Number(v.serviceValue)}%)` : ''}`, inr(v.serviceAmount)) : ''}
${Number(v.discountAmount) ? row(`Discount${v.discountType === 'percent' ? ` (${Number(v.discountValue)}%)` : ''}`, '− ' + inr(v.discountAmount)) : ''}
${row('Grand total', inr(v.grandTotal), true)}
${row('Advance to confirm', inr(v.advanceAmount))}${row('Balance', inr(v.balanceAmount))}</table>
<div class="foot">${v.notes ? `<h3>Notes</h3><p>${esc(v.notes)}</p>` : ''}${v.terms ? `<h3>Terms</h3><p>${esc(v.terms)}</p>` : ''}</div>
${biz.quotationFooter ? `<p class="sm" style="white-space:pre-wrap">${esc(biz.quotationFooter)}</p>` : ''}${docFooter(biz)}</body></html>`;
}

export async function renderPdf(html: string) {
  const browser = await chromium.launch({ executablePath: config.chromiumPath, args: ['--no-sandbox'] });
  try { const p = await browser.newPage(); await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
    return Buffer.from(await p.pdf({ format: 'A4', printBackground: true, margin: { top: '16mm', bottom: '18mm', left: '14mm', right: '14mm' } })); }
  finally { await browser.close(); }
}

/** Renders the current (non-draft) quotation of a request to PDF. Returns null when there is nothing to send. */
export async function quotationPdfForRequest(requestId: number) {
  const { db } = await import('../db/client.js'); const { cateringRequests, quotations, quotationVersions } = await import('../db/schema.js'); const { and, eq } = await import('drizzle-orm');
  const [r] = await db.select().from(cateringRequests).where(eq(cateringRequests.id, requestId)); if (!r) return null;
  const [q] = await db.select().from(quotations).where(eq(quotations.requestId, requestId)); if (!q) return null;
  const [v] = await db.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, q.id), eq(quotationVersions.version, q.currentVersion))); if (!v || v.status === 'draft') return null;
  return { pdf: await renderPdf(quoteHtml(q, v, r, await getBusiness())), name: `${q.quoteNo}-v${v.version}.pdf`, q, v, r };
}
