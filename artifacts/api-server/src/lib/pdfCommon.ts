import fs from 'node:fs';
import path from 'node:path';
import type { Business } from './business.js';
const A = path.resolve(process.cwd(), 'assets');
export const b64 = (p: string) => fs.readFileSync(path.join(A, p)).toString('base64');
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const inr = (n: unknown) => '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const dt = (d: unknown) => d ? new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const fontCss = () => `@font-face{font-family:Poppins;font-weight:400;src:url(data:font/ttf;base64,${b64('fonts/Poppins_400Regular.ttf')})}
@font-face{font-family:Poppins;font-weight:600;src:url(data:font/ttf;base64,${b64('fonts/Poppins_600SemiBold.ttf')})}
@font-face{font-family:Tamil;font-weight:400;src:url(data:font/ttf;base64,${b64('fonts/NotoSansTamil_500Medium.ttf')})}
@font-face{font-family:Tamil;font-weight:700;src:url(data:font/ttf;base64,${b64('fonts/NotoSansTamil_700Bold.ttf')})}`;
export const headerCss = `.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #b8860b;padding-bottom:10px;gap:16px}.top .m{text-align:right}
.brand{display:flex;gap:12px;align-items:center}.brand img{height:78px}.bn{font-size:15px;font-weight:600;color:#7a1f1f;line-height:1.2}.bt{font-size:9.5px;color:#9a7b1c;letter-spacing:.4px}.bl{font-size:9.5px;color:#6b5f55;line-height:1.35}`;
/** Logo (original artwork) + business details from Settings, with the document title on the right. */
export function docHeader(biz: Business, title: string, metaHtml: string) {
  const l2 = [biz.phone && `Phone: ${esc(biz.phone)}`, biz.whatsapp && `WhatsApp: ${esc(biz.whatsapp)}`, biz.email && esc(biz.email), biz.website && esc(biz.website)].filter(Boolean).join(' • ');
  const l3 = [biz.gstin && `GSTIN: ${esc(biz.gstin)}`, biz.fssai && `FSSAI: ${esc(biz.fssai)}`].filter(Boolean).join(' • ');
  return `<div class="top"><div class="brand"><img alt="" src="data:image/jpeg;base64,${b64('logo.jpg')}"><div><div class="bn">${esc(biz.name)}</div>${biz.tagline ? `<div class="bt">${esc(biz.tagline)}</div>` : ''}${biz.address ? `<div class="bl">${esc(biz.address)}</div>` : ''}${l2 ? `<div class="bl">${l2}</div>` : ''}${l3 ? `<div class="bl">${l3}</div>` : ''}</div></div>
<div class="m"><h1>${title}</h1>${metaHtml}</div></div>`;
}
export const docFooter = (biz: Business, extra = '') => `<div class="wm">${extra ? esc(extra) + '<br>' : ''}${esc(biz.name)}${biz.phone ? ' • ' + esc(biz.phone) : ''}${biz.email ? ' • ' + esc(biz.email) : ''}</div>`;
