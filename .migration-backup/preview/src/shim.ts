/* In-browser stand-in for the Kannan API, used ONLY by the shareable preview page (no server is reachable from there).
   It mirrors the real API's routes, roles, validation and money maths (quoteCalc + tamilCalendar are the backend's own code). */
import { quoteInput, calcQuote } from '../../backend/src/lib/quoteCalc';
import { tamilMonthGrid } from '../../backend/src/lib/tamilCalendar';
import { PERMS } from '../../backend/src/lib/rbac';
import MENU from './menu-data.json';

const API = 'http://localhost:4000', KEY = 'kannan-demo-v4';
const realFetch = window.fetch.bind(window);
const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const now = () => new Date().toISOString();
const r2 = (n: number) => Math.round(n * 100) / 100;
const S_ = (n: number) => String(r2(n));

import LOGO from '../../admin/public/logo.png';
type St = any;
function fresh(): St {
  return { seq: {}, users: [{ id: 1, name: 'Super Admin', phone: '9000000001', username: 'admin', email: null, role: 'super_admin', pw: 'ChangeMe#2026', active: true }],
    dishes: (MENU as any).dishes.map((d: any) => ({ ...d })), pkgs: (MENU as any).pkgs.map((p: any) => ({ ...p })), det: JSON.parse(JSON.stringify((MENU as any).det)), cats: (MENU as any).cats,
    reqs: [], items: [], hist: [], quotes: [], bookings: [], pays: [], exps: [], tasks: [], notes: [], notifs: [], blocked: [], wsNotes: {},
    slots: [{ slot: 'morning', label: 'Morning', startTime: '05:00', endTime: '12:00', maxEvents: 1, active: true }, { slot: 'afternoon', label: 'Afternoon', startTime: '12:00', endTime: '17:00', maxEvents: 1, active: true }, { slot: 'evening', label: 'Evening', startTime: '17:00', endTime: '23:00', maxEvents: 1, active: true }] };
}

function seedDemo(s: St) {
  const day = (o: number) => iso(new Date(Date.now() + o * 864e5));
  const cust = [['Priya Raman', '9841011001'], ['Arun Kumar', '9841011002'], ['Meena Subramanian', '9841011003'], ['Karthik Venkat', '9841011004'], ['Lakshmi Narayanan', '9841011005']];
  cust.forEach(([name, phone]) => s.users.push({ id: nid(s, 'user') + 1, name, phone, username: null, email: null, role: 'customer', pw: 'demo12345', active: true, createdAt: day(-210 + s.users.length * 38) + 'T09:00:00.000Z' }));
  const staff: any[] = [['Ravi Shankar', '9000000002', 'booking_manager'], ['Divya Menon', '9000000003', 'accounts_manager'], ['Suresh Babu', '9000000004', 'event_supervisor']];
  staff.forEach(([name, phone, role]) => s.users.push({ id: nid(s, 'user') + 1, name, phone, username: null, email: null, role, pw: 'DemoStaff#2026', active: true }));
  const priced = s.pkgs.filter((p: any) => p.price && p.priceBasis === 'per_plate'); const fn = ['Wedding', 'Reception', 'Engagement', 'Seemantham', 'Birthday', 'Wedding'];
  // [customer idx, offset days, guests, state, paid %]
  const plan: [number, number, number, string, number][] = [[0, -165, 450, 'completed', 100], [1, -128, 300, 'completed', 100], [2, -96, 600, 'completed', 100], [3, -63, 350, 'completed', 100], [4, -31, 500, 'completed', 100], [0, -6, 420, 'completed', 100], [3, 0, 500, 'confirmed', 60], [4, 0, 300, 'confirmed', 30], [2, 3, 350, 'confirmed', 50], [0, 9, 800, 'confirmed', 60], [1, 9, 300, 'confirmed', 40], [1, 21, 400, 'confirmed', 50], [2, 34, 650, 'confirmed', 40], [3, 15, 250, 'quote_approved', 0], [4, 28, 320, 'quote_sent', 0], [0, 40, 500, 'under_review', 0], [1, 47, 280, 'submitted', 0], [2, 52, 420, 'submitted', 0]];
  plan.forEach(([ci, off, guests, state, pct], i) => {
    const u = s.users.find((x: any) => x.phone === cust[ci][1]); const pk = priced[(i * 3) % priced.length]; const id = nid(s, 'req') + 100;
    const r: any = { id, requestNo: no(s, 'REQ'), userId: u.id, status: 'submitted', customerName: u.name, customerPhone: u.phone, customerEmail: null, customerAddress: null, functionType: fn[i % fn.length], eventDate: day(off), eventTime: ['Morning 6 AM', 'Afternoon 12 PM', 'Evening 6 PM'][i % 3], venueName: ['Sri Venkateswara Mahal', 'Lakshmi Kalyana Mandapam', 'Rani Meyyammai Hall', 'Hotel Grand Palace'][i % 4], venueAddress: 'Chennai', guestCount: guests, foodPref: 'veg', packageId: pk.id, specialInstructions: null, notes: null, estimatedTotal: pk.price * guests, estimateNote: 'Estimate only', internalNotes: null, createdAt: day(off - 20) + 'T09:00:00.000Z', updatedAt: now() };
    s.reqs.push(r); addHist(s, id, 'submitted', null, u.id);
    (s.det[pk.id]?.sections ?? []).flatMap((x: any) => x.items).slice(0, 8).forEach((it: any) => s.items.push({ id: nid(s, 'item'), requestId: id, dishId: it.dishId, nameTa: it.nameTa, foodType: it.foodType, quantity: 1, isExtra: false, unitPrice: null }));
    if (state === 'submitted') return;
    if (state === 'under_review') { r.status = 'under_review'; addHist(s, id, 'under_review', null, 1); return; }
    const qt: any = { id: nid(s, 'quote'), quoteNo: no(s, 'QT'), requestId: id, currentVersion: 1, status: 'sent', createdAt: now(), versions: [] };
    const inp = quoteInput.parse({ pricingMode: 'per_plate', rate: Number(pk.price), guests, serviceType: 'percent', serviceValue: 5, discountType: 'percent', discountValue: i % 2 ? 3 : 0, additionalCharges: [{ description: 'Banana leaf & serving staff', amount: 6000 + guests * 4 }], advanceType: 'percent', advanceValue: 50, terms: 'Advance is required to confirm the booking. Final guest count to be confirmed 3 days before the event.' });
    const v: any = mkVer(s, qt, 1, inp, snapshot(s, id), pk.nameTa); v.status = state === 'quote_sent' ? 'sent' : 'approved'; v.sentAt = now(); qt.versions.push(v); qt.status = v.status; s.quotes.push(qt);
    r.status = state === 'quote_sent' ? 'quote_sent' : 'quote_approved'; addHist(s, id, 'quote_sent', `Quotation ${qt.quoteNo} v1`, 1);
    if (state === 'quote_sent' || state === 'quote_approved') return;
    const bk: any = { id: nid(s, 'bk'), bookingNo: no(s, 'BK'), requestId: id, quotationVersionId: v.id, eventDate: r.eventDate, slot: ['morning', 'afternoon', 'evening'][i % 3], status: state === 'completed' ? 'completed' : 'confirmed', confirmedBy: 1, confirmedAt: now(), cancelledReason: null, workspaceNotes: null, createdAt: now() };
    s.bookings.push(bk); r.status = state; addHist(s, id, 'confirmed', bk.bookingNo, 1);
    const total = Number(v.grandTotal), adv = r2(total * 0.5);
    const pay = (amt: number, m: string, on: string, ref?: string) => s.pays.push({ id: nid(s, 'pay'), receiptNo: no(s, 'RC'), bookingId: bk.id, amount: S_(amt), method: m, reference: ref ?? null, paidOn: on, note: null, status: 'received', voidReason: null, recordedBy: 1, createdAt: now() });
    if (pct === 100) { pay(adv, 'upi', day(off - 14), 'UTR' + (4000 + i)); pay(r2(total - adv), 'bank_transfer', day(off - 1), 'NEFT' + (7000 + i)); } else if (pct > 0) { pay(r2(total * pct / 100), 'upi', day(-3 - i), 'UTR' + (5000 + i)); }
    (['rice', 'vegetables', 'staff_wages', 'transport'] as const).forEach((c, k) => { if (off < 0 || k < 2) s.exps.push({ id: nid(s, 'exp'), bookingId: bk.id, category: c, amount: S_(total * [0.28, 0.14, 0.04, 0.12][k]), spentOn: day(off - 2 + k), vendor: ['Annapoorna Stores', 'Crew payout', 'Murugan Transport', 'Koyambedu Mandi'][k], note: null, recordedBy: 1, createdAt: now() }); });
  });
  s.tasks.push({ id: nid(s, 'task'), bookingId: s.bookings.find((b: any) => b.status === 'confirmed').id, title: 'Confirm vegetables order with Koyambedu supplier', assignedTo: 9, status: 'todo', dueDate: day(5), notes: null });
  s.blocked.push({ id: nid(s, 'blk'), date: day(60), slot: null, reason: 'Muhurtham-free period', createdBy: 1 });
  ['Welcome to Kannan A to Z Catering! Browse menus and request your quotation.'].forEach((m) => notify(s, 1, 'Welcome', m));
}

let mem: St | null = null;
const load = (): St => { try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch { /* ignore */ } if (!mem) { mem = fresh(); seedDemo(mem); save(mem); } return mem; };
const save = (s: St) => { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };
const nid = (s: St, k: string) => (s.seq[k] = (s.seq[k] ?? 0) + 1);
const no = (s: St, p: string) => `KAN-${p}-${new Date().getFullYear()}-${String(nid(s, 'no' + p)).padStart(5, '0')}`;

const res = (status: number, body: any, headers: Record<string, string> = { 'Content-Type': 'application/json' }) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
const ok = (b: any, st = 200) => res(st, b);
const err = (st: number, m: string, details?: any) => res(st, details ? { error: m, details } : { error: m });
const bad = (field: string, m: string) => err(400, 'Validation failed', { [field]: [m] });
const pubUser = (u: any) => ({ id: u.id, name: u.name, phone: u.phone, username: u.username ?? null, email: u.email ?? null, role: u.role });
const tokens = (u: any) => ({ user: pubUser(u), accessToken: 'demo-' + u.id, refreshToken: 'demo-refresh-' + u.id });
const isStaff = (u: any) => u && u.role !== 'customer';
const can = (u: any, p: string) => !!u && (PERMS[u.role] as string[] | undefined)?.includes(p);
const NA = () => err(403, 'You do not have permission to do this');
const money = (v: any) => Number(v ?? 0);

function esc(x: any) { return String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]); }
const inr = (n: any) => '₹' + money(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });

// ── helpers over state ──
const reqOf = (s: St, id: number) => s.reqs.find((r: any) => r.id === id);
const quoteOf = (s: St, rid: number) => s.quotes.find((q: any) => q.requestId === rid);
const curVer = (q: any) => q.versions.find((v: any) => v.version === q.currentVersion);
const bookingOfReq = (s: St, rid: number) => s.bookings.find((b: any) => b.requestId === rid);
const paid = (s: St, bid: number) => r2(s.pays.filter((p: any) => p.bookingId === bid && p.status === 'received').reduce((a: number, p: any) => a + money(p.amount), 0));
const verOf = (s: St, b: any) => { const q = quoteOf(s, b.requestId); return q?.versions.find((v: any) => v.id === b.quotationVersionId); };
const suggestSlot = (t: string) => /^afternoon/i.test(t) ? 'afternoon' : /^evening|night/i.test(t) ? 'evening' : /^morning/i.test(t) ? 'morning' : null;
const addHist = (s: St, requestId: number, status: string, note: string | null, by: number | null) => s.hist.push({ id: nid(s, 'hist'), requestId, status, note, changedBy: by, createdAt: now() });
const notify = (s: St, userId: number, title: string, body: string, requestId?: number) => s.notifs.push({ id: nid(s, 'notif'), userId, title, body, requestId: requestId ?? null, readAt: null, createdAt: now() });
const snapshot = (s: St, rid: number) => s.items.filter((i: any) => i.requestId === rid).map((i: any) => ({ nameTa: i.nameTa, quantity: i.quantity, foodType: i.foodType }));

function slotCheck(s: St, d: string, slot: string, ignore?: number) {
  const st = s.slots.find((x: any) => x.slot === slot); if (!st || !st.active) return { ok: false, reason: 'This slot is not available for booking' };
  const b = s.blocked.find((x: any) => x.date === d && (!x.slot || x.slot === slot)); if (b) return { ok: false, reason: `Date is blocked${b.reason ? ': ' + b.reason : ''}` };
  const n = s.bookings.filter((x: any) => x.eventDate === d && x.slot === slot && x.status === 'confirmed' && x.id !== ignore).length;
  return n >= st.maxEvents ? { ok: false, reason: `This slot is already booked on ${d}` } : { ok: true, reason: '' };
}

// ── printable documents (the live system renders these as PDFs) ──
const DEFBIZ: any = { name: 'Kannan A to Z Catering', tagline: 'Premium South Indian Wedding Catering', address: '', phone: '', whatsapp: '', email: '', website: '', gstin: '', fssai: '', bankName: '', accountName: '', accountNo: '', ifsc: '', upi: '', quotationFooter: '', invoiceNotes: 'Thank you for choosing us for your celebration!', invoiceTerms: 'Balance, if any, is payable on receipt of this invoice.' };
const bizOf = () => ({ ...DEFBIZ, ...((load() as any).biz ?? {}) });
function docHtml(title: string, body: string) {
  const b = bizOf(); const l2 = [b.phone && 'Phone: ' + b.phone, b.whatsapp && 'WhatsApp: ' + b.whatsapp, b.email, b.website].filter(Boolean).join(' • '), l3 = [b.gstin && 'GSTIN: ' + b.gstin, b.fssai && 'FSSAI: ' + b.fssai].filter(Boolean).join(' • ');
  return `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#2b2420}h1{color:#7a1f1f;margin:14px 0 8px}table{width:100%;border-collapse:collapse}td{padding:6px;border-bottom:1px solid #eee}td:last-child{text-align:right}.g td{font-weight:700;color:#7a1f1f;border-top:2px solid #b8860b}.n{background:#fff8e1;border:1px solid #e6d9bd;padding:8px;border-radius:8px;font-size:12px}.hd{display:flex;gap:14px;align-items:center;border-bottom:3px solid #b8860b;padding-bottom:10px}.hd img{height:78px}.hd b{font-size:17px;color:#7a1f1f}.hd div div{font-size:11px;color:#6b5f55}.stamp{display:inline-block;border:3px solid #1a7f37;color:#1a7f37;border-radius:8px;padding:0 12px;font-weight:700;letter-spacing:3px;transform:rotate(-8deg)}</style>
<div class="n">Preview document. The live system produces this as a branded PDF.</div><div class="hd"><img src="${LOGO}" alt="Kannan A to Z Catering"><div><b>${esc(b.name)}</b>${b.tagline ? `<div style="color:#9a7b1c">${esc(b.tagline)}</div>` : ''}${b.address ? `<div>${esc(b.address)}</div>` : ''}${l2 ? `<div>${esc(l2)}</div>` : ''}${l3 ? `<div>${esc(l3)}</div>` : ''}</div></div>${body}${title.startsWith('QUO') || !b.quotationFooter ? '' : ''}`;
}
function invoiceDoc(s: St, bk: any) {
  const r = reqOf(s, bk.requestId), v = verOf(s, bk), b = bizOf(), pays = s.pays.filter((p: any) => p.bookingId === bk.id && p.status === 'received'), pd = paid(s, bk.id), bal = Math.max(0, money(v.grandTotal) - pd);
  const ex = (v.additionalCharges ?? []).map((e: any) => `<tr><td>${esc(e.description)}</td><td>${inr(e.amount)}</td></tr>`).join('');
  const bank = [['Bank', b.bankName], ['Account name', b.accountName], ['Account no.', b.accountNo], ['IFSC', b.ifsc], ['UPI', b.upi]].filter(([, x]) => x);
  return docHtml('INV-' + bk.bookingNo, `<h1 style="color:#145a32">INVOICE ${esc(invNo(bk))} ${bal <= 0 ? '<span class="stamp">PAID</span>' : ''}</h1><p><b>${esc(r.customerName)}</b> · ${esc(r.customerPhone)}<br>${esc(r.functionType)} · ${esc(bk.eventDate)} · ${esc(r.venueName)} · ${v.guests} guests<br><small>Booking ${esc(bk.bookingNo)}</small></p>
  <p style="font-family:'Noto Sans Tamil',sans-serif">${(v.menuSnapshot ?? []).map((m: any) => esc(m.nameTa)).join(' · ')}</p><table><tr><td>Catering</td><td>${inr(v.menuAmount)}</td></tr>${ex}<tr><td>Subtotal</td><td>${inr(v.subtotal)}</td></tr><tr><td>Service charge</td><td>${inr(v.serviceAmount)}</td></tr><tr><td>Discount</td><td>− ${inr(v.discountAmount)}</td></tr><tr class="g"><td>Invoice total</td><td>${inr(v.grandTotal)}</td></tr></table>
  <h3>Payments received</h3><table>${pays.map((p: any) => `<tr><td>${esc(p.paidOn)} · ${esc(String(p.method).replace('_', ' '))} · ${esc(p.receiptNo)}</td><td>${inr(p.amount)}</td></tr>`).join('') || '<tr><td>None yet</td><td></td></tr>'}<tr class="g"><td>${bal > 0 ? 'Balance due' : 'Balance'}</td><td>${inr(bal)}</td></tr></table>
  ${bank.length && bal > 0 ? `<h3>Pay by bank / UPI</h3><table>${bank.map(([k, x]) => `<tr><td>${k}</td><td>${esc(x)}</td></tr>`).join('')}</table>` : ''}<p>${esc(b.invoiceNotes)}</p><p style="font-size:12px;color:#6b5f55">${esc(b.invoiceTerms)}</p>`);
}
const invNo = (b: any) => String(b.bookingNo).includes('-BK-') ? String(b.bookingNo).replace('-BK-', '-INV-') : 'INV-' + b.bookingNo;
function quoteDoc(q: any, v: any, r: any) {
  const ex = (v.additionalCharges ?? []).map((e: any) => `<tr><td>${esc(e.description)}</td><td>${inr(e.amount)}</td></tr>`).join('');
  return docHtml(q.quoteNo, `<h1>QUOTATION ${esc(q.quoteNo)} · v${v.version}</h1><p><b>${esc(r.customerName)}</b> · ${esc(r.customerPhone)}<br>${esc(r.functionType)} · ${esc(r.eventDate)} · ${esc(r.venueName)} · ${v.guests} guests</p>
  <p style="font-family:'Noto Sans Tamil',sans-serif">${(v.menuSnapshot ?? []).map((m: any) => esc(m.nameTa)).join(' · ')}</p><table><tr><td>Menu</td><td>${inr(v.menuAmount)}</td></tr>${ex}<tr><td>Subtotal</td><td>${inr(v.subtotal)}</td></tr>
  <tr><td>Service charge</td><td>${inr(v.serviceAmount)}</td></tr><tr><td>Discount</td><td>− ${inr(v.discountAmount)}</td></tr><tr class="g"><td>Grand total</td><td>${inr(v.grandTotal)}</td></tr><tr><td>Advance</td><td>${inr(v.advanceAmount)}</td></tr><tr><td>Balance</td><td>${inr(v.balanceAmount)}</td></tr></table>
  <p>${esc(v.notes ?? '')}</p><p style="font-size:12px;color:#6b5f55">${esc(v.terms ?? '')}</p>`);
}
function receiptDoc(s: St, p: any) {
  const b = s.bookings.find((x: any) => x.id === p.bookingId), r = reqOf(s, b.requestId), v = verOf(s, b), pd = paid(s, b.id);
  return docHtml(p.receiptNo, `<h1>PAYMENT RECEIPT ${esc(p.receiptNo)}</h1><p style="font-size:28px;color:#145a32"><b>${inr(p.amount)}</b> received${p.status === 'void' ? ' — <span style="color:#b42318">VOID</span>' : ''}</p>
  <table><tr><td>From</td><td>${esc(r.customerName)} (${esc(r.customerPhone)})</td></tr><tr><td>Booking</td><td>${esc(b.bookingNo)} · ${esc(b.eventDate)} (${esc(b.slot)})</td></tr><tr><td>Method</td><td>${esc(String(p.method).replace('_', ' '))}${p.reference ? ' · ' + esc(p.reference) : ''}</td></tr>
  <tr><td>Quotation total</td><td>${inr(v.grandTotal)}</td></tr><tr><td>Paid to date</td><td>${inr(pd)}</td></tr><tr class="g"><td>Balance due</td><td>${inr(Math.max(0, money(v.grandTotal) - pd))}</td></tr></table>`);
}
const blobUrl = (html: string) => URL.createObjectURL(new Blob([html], { type: 'text/html' }));

// ── reports ──
function report(s: St, type: string, from: string, to: string) {
  const inR = (d: string) => d >= from && d <= to;
  const bk = (b: any) => { const r = reqOf(s, b.requestId), v = verOf(s, b); return { b, r, v }; };
  if (type === 'bookings') { const rows = s.bookings.filter((b: any) => inR(b.eventDate)).sort((a: any, c: any) => a.eventDate.localeCompare(c.eventDate)).map((b: any) => { const { r, v } = bk(b); return { booking_no: b.bookingNo, event_date: b.eventDate, slot: b.slot, customer_name: r.customerName, customer_phone: r.customerPhone, function_type: r.functionType, guest_count: r.guestCount, status: b.status, total: money(v?.grandTotal) }; });
    return { title: 'Bookings', rows, totals: { total: r2(rows.filter((x: any) => x.status !== 'cancelled').reduce((a: number, x: any) => a + x.total, 0)) }, columns: [['booking_no', 'Booking'], ['event_date', 'Event date'], ['slot', 'Slot'], ['customer_name', 'Customer'], ['customer_phone', 'Mobile'], ['function_type', 'Function'], ['guest_count', 'Guests'], ['status', 'Status'], ['total', 'Quotation total (₹)', 1]] }; }
  if (type === 'payments') { const rows = s.pays.filter((p: any) => inR(p.paidOn)).map((p: any) => { const b = s.bookings.find((x: any) => x.id === p.bookingId), r = reqOf(s, b.requestId); return { receipt_no: p.receiptNo, paid_on: p.paidOn, customer_name: r.customerName, booking_no: b.bookingNo, method: p.method, reference: p.reference ?? '', amount: money(p.amount), status: p.status }; });
    return { title: 'Payments received', rows, totals: { amount: r2(rows.filter((x: any) => x.status === 'received').reduce((a: number, x: any) => a + x.amount, 0)) }, columns: [['receipt_no', 'Receipt'], ['paid_on', 'Date'], ['customer_name', 'Customer'], ['booking_no', 'Booking'], ['method', 'Method'], ['reference', 'Reference'], ['amount', 'Amount (₹)', 1], ['status', 'Status']] }; }
  if (type === 'outstanding') { const rows = outstanding(s).map((x: any) => ({ booking_no: x.booking_no, event_date: x.event_date, customer_name: x.customer_name, customer_phone: x.customer_phone, total: x.total, paid: x.paid, balance: x.balance }));
    const t = (k: string) => r2(rows.reduce((a: number, x: any) => a + x[k], 0)); return { title: 'Outstanding balances', rows, totals: { total: t('total'), paid: t('paid'), balance: t('balance') }, columns: [['booking_no', 'Booking'], ['event_date', 'Event date'], ['customer_name', 'Customer'], ['customer_phone', 'Mobile'], ['total', 'Total (₹)', 1], ['paid', 'Paid (₹)', 1], ['balance', 'Balance (₹)', 1]] }; }
  if (type === 'expenses') { const rows = s.exps.filter((e: any) => inR(e.spentOn)).sort((a: any, c: any) => a.spentOn.localeCompare(c.spentOn)).map((e: any) => ({ spent_on: e.spentOn, category: e.category, vendor: e.vendor ?? '', booking_no: s.bookings.find((b: any) => b.id === e.bookingId)?.bookingNo ?? 'General', note: e.note ?? '', amount: money(e.amount) }));
    return { title: 'Expenses', rows, totals: { amount: r2(rows.reduce((a: number, x: any) => a + x.amount, 0)) }, columns: [['spent_on', 'Date'], ['category', 'Category'], ['vendor', 'Vendor'], ['booking_no', 'Booking'], ['note', 'Note'], ['amount', 'Amount (₹)', 1]] }; }
  if (type === 'profit') { const rows = s.bookings.filter((b: any) => ['confirmed', 'completed'].includes(b.status) && inR(b.eventDate)).map((b: any) => { const { r, v } = bk(b); const ex = r2(s.exps.filter((e: any) => e.bookingId === b.id).reduce((a: number, e: any) => a + money(e.amount), 0)); const t = money(v?.grandTotal);
      return { booking_no: b.bookingNo, event_date: b.eventDate, customer_name: r.customerName, total: t, received: paid(s, b.id), expenses: ex, margin: r2(t - ex) }; });
    const t = (k: string) => r2(rows.reduce((a: number, x: any) => a + x[k], 0)); return { title: 'Event profitability (quotation total − event expenses)', rows, totals: { total: t('total'), received: t('received'), expenses: t('expenses'), margin: t('margin') }, columns: [['booking_no', 'Booking'], ['event_date', 'Event date'], ['customer_name', 'Customer'], ['total', 'Total (₹)', 1], ['received', 'Received (₹)', 1], ['expenses', 'Expenses (₹)', 1], ['margin', 'Margin (₹)', 1]] }; }
  if (type === 'monthly') { const rows: any[] = []; const a = new Date(from.slice(0, 7) + '-01T00:00:00'), z = new Date(to.slice(0, 7) + '-01T00:00:00');
    for (const d = new Date(a); d <= z; d.setMonth(d.getMonth() + 1)) { const m = iso(d).slice(0, 7); const bs = s.bookings.filter((b: any) => ['confirmed', 'completed'].includes(b.status) && b.eventDate.slice(0, 7) === m);
      rows.push({ month: m, bookings: bs.length, booked_value: r2(bs.reduce((x: number, b: any) => x + money(verOf(s, b)?.grandTotal), 0)), received: r2(s.pays.filter((p: any) => p.status === 'received' && p.paidOn.slice(0, 7) === m).reduce((x: number, p: any) => x + money(p.amount), 0)), expenses: r2(s.exps.filter((e: any) => e.spentOn.slice(0, 7) === m).reduce((x: number, e: any) => x + money(e.amount), 0)) }); }
    const t = (k: string) => r2(rows.reduce((x: number, y: any) => x + y[k], 0)); return { title: 'Monthly summary', rows, totals: { bookings: t('bookings'), booked_value: t('booked_value'), received: t('received'), expenses: t('expenses') }, columns: [['month', 'Month'], ['bookings', 'Bookings'], ['booked_value', 'Booked value (₹)', 1], ['received', 'Received (₹)', 1], ['expenses', 'Expenses (₹)', 1]] }; }
  if (type === 'revenue') { const rows = live(s).filter((b: any) => inR(b.eventDate)).sort((a: any, c: any) => a.eventDate.localeCompare(c.eventDate)).map((b: any) => { const r = reqOf(s, b.requestId), t = bval(s, b), c = paid(s, b.id); return { booking_no: b.bookingNo, event_date: b.eventDate, customer_name: r.customerName, function_type: r.functionType, total: t, collected: c, balance: r2(t - c) }; });
    const t = (k: string) => sumBy(rows, (x) => x[k]); return { title: 'Revenue (confirmed & completed bookings)', rows, totals: { total: t('total'), collected: t('collected'), balance: t('balance') }, columns: [{ key: 'booking_no', label: 'Booking' }, { key: 'event_date', label: 'Event date' }, { key: 'customer_name', label: 'Customer' }, { key: 'function_type', label: 'Function' }, { key: 'total', label: 'Booking value', money: true }, { key: 'collected', label: 'Collected', money: true }, { key: 'balance', label: 'Balance', money: true }] }; }
  if (type === 'pnl') { const p = biPnl(s, from, to).summary; return { title: 'Profit & Loss', rows: [{ line: 'Total revenue (recognised)', amount: p.revenue }, { line: 'Direct event costs', amount: p.directCosts }, { line: 'Gross profit', amount: p.grossProfit }, { line: 'Operating expenses (general)', amount: p.operatingExpenses }, { line: 'Net profit', amount: p.netProfit }, { line: 'Profit margin %', amount: p.margin }], columns: [{ key: 'line', label: 'Line' }, { key: 'amount', label: 'Amount', money: true }] }; }
  if (type === 'customers') { const rows = s.users.filter((u: any) => u.role === 'customer').map((u: any) => { const rs = s.reqs.filter((r: any) => r.userId === u.id), bk = live(s).filter((b: any) => rs.some((r: any) => r.id === b.requestId)); return { name: u.name, phone: u.phone, email: u.email ?? '', requests: rs.length, bookings: bk.length, value: sumBy(bk, (b) => bval(s, b)) }; }).sort((a: any, c: any) => c.value - a.value);
    return { title: 'Customers', rows, totals: { value: sumBy(rows, (x) => x.value) }, columns: [{ key: 'name', label: 'Customer' }, { key: 'phone', label: 'Mobile' }, { key: 'email', label: 'E-mail' }, { key: 'requests', label: 'Requests' }, { key: 'bookings', label: 'Bookings' }, { key: 'value', label: 'Booked value', money: true }] }; }
  if (type === 'menus') { const d: Record<string, any> = {}; s.reqs.filter((r: any) => inR(r.eventDate) && r.status !== 'cancelled').forEach((r: any) => s.items.filter((i: any) => i.requestId === r.id).forEach((i: any) => { const x = (d[i.nameTa + i.foodType] ??= { dish: i.nameTa, type: i.foodType, requests: 0, quantity: 0 }); x.requests++; x.quantity += i.quantity; }));
    return { title: 'Menu popularity', rows: Object.values(d).sort((a: any, c: any) => c.requests - a.requests), columns: [{ key: 'dish', label: 'Dish' }, { key: 'type', label: 'Veg / Non-Veg' }, { key: 'requests', label: 'Requests' }, { key: 'quantity', label: 'Quantity' }] }; }
  if (type === 'foodpref') { const d: Record<string, any> = {}; s.reqs.filter((r: any) => inR(r.eventDate) && r.status !== 'cancelled').forEach((r: any) => { const x = (d[r.foodPref] ??= { preference: r.foodPref, requests: 0, guests: 0 }); x.requests++; x.guests += r.guestCount; }); const rows = Object.values(d);
    return { title: 'Veg / Non-Veg demand', rows, totals: { requests: sumBy(rows, (x) => x.requests), guests: sumBy(rows, (x) => x.guests) }, columns: [{ key: 'preference', label: 'Preference' }, { key: 'requests', label: 'Requests' }, { key: 'guests', label: 'Guests' }] }; }
  return null;
}
function outstanding(s: St) {
  return s.bookings.filter((b: any) => b.status === 'confirmed').map((b: any) => { const r = reqOf(s, b.requestId), t = money(verOf(s, b)?.grandTotal), p = paid(s, b.id); return { id: b.id, booking_no: b.bookingNo, event_date: b.eventDate, customer_name: r.customerName, customer_phone: r.customerPhone, total: t, paid: p, balance: r2(t - p) }; })
    .filter((x: any) => x.balance > 0).sort((a: any, c: any) => a.event_date.localeCompare(c.event_date));
}


// ── business intelligence (mirrors backend/src/routes/admin/bi.ts, computed from the in-page state) ──
const fyOf = (d: Date) => { const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return { from: `${y}-04-01`, to: `${y + 1}-03-31`, label: `FY ${y}-${String(y + 1).slice(2)}` }; };
function biRange(range: string, from?: string, to?: string) {
  const n = new Date(), t = iso(n);
  if (range === 'today') return { from: t, to: t, label: 'Today' };
  if (range === 'week') { const a = new Date(n); a.setDate(n.getDate() - ((n.getDay() + 6) % 7)); const e = new Date(a); e.setDate(a.getDate() + 6); return { from: iso(a), to: iso(e), label: 'This week' }; }
  if (range === 'fy') return fyOf(n);
  if (range === 'custom' && from && to) return { from, to, label: `${from} to ${to}` };
  return { from: iso(new Date(n.getFullYear(), n.getMonth(), 1)), to: iso(new Date(n.getFullYear(), n.getMonth() + 1, 0)), label: 'This month' };
}
const calSt = (b: any, r: any) => b?.status === 'completed' ? 'completed' : b?.status === 'cancelled' || r.status === 'cancelled' ? 'cancelled' : b?.status === 'confirmed' ? 'confirmed' : r.status === 'quote_approved' ? 'approved' : ['quote_sent', 'changes_requested'].includes(r.status) ? 'quote_sent' : 'request_pending';
const bval = (s: St, b: any) => money(verOf(s, b)?.grandTotal), bspent = (s: St, b: any) => r2(s.exps.filter((e: any) => e.bookingId === b.id).reduce((a: number, e: any) => a + money(e.amount), 0));
const live = (s: St) => s.bookings.filter((b: any) => ['confirmed', 'completed'].includes(b.status));
const sumBy = (a: any[], f: (x: any) => number) => r2(a.reduce((t, x) => t + f(x), 0));
const mkey = (d: string) => d.slice(0, 7);
function biDashboard(s: St, q: Record<string, string>) {
  const R = biRange(q.range ?? 'month', q.from, q.to), t = iso(), inR = (d: string) => d >= R.from && d <= R.to; const L = live(s);
  const rq = s.reqs, bs = s.bookings, custs = s.users.filter((u: any) => u.role === 'customer'); const byUser: Record<number, any[]> = {}; rq.forEach((r: any) => (byUser[r.userId] ??= []).push(r));
  const rep = Object.values(byUser).filter((a) => a.length > 1);
  const mStart = t.slice(0, 7) + '-01';
  const counts = { totalRequests: rq.length, newRequests: rq.filter((r: any) => r.status === 'submitted').length, pendingQuotes: rq.filter((r: any) => ['submitted', 'under_review', 'changes_requested'].includes(r.status)).length, approvedQuotes: rq.filter((r: any) => r.status === 'quote_approved').length,
    confirmedBookings: bs.filter((b: any) => b.status === 'confirmed').length, upcomingEvents: bs.filter((b: any) => b.status === 'confirmed' && b.eventDate >= t).length, completedEvents: bs.filter((b: any) => b.status === 'completed').length, cancelledBookings: bs.filter((b: any) => b.status === 'cancelled').length,
    totalCustomers: custs.length, returningCustomers: rep.length, todaysEvents: bs.filter((b: any) => b.status === 'confirmed' && b.eventDate === t).length,
    today: { requests: rq.filter((r: any) => String(r.createdAt).slice(0, 10) === t).length, pendingQuotes: 0, approvedQuotes: 0, confirmed: bs.filter((b: any) => b.status === 'confirmed' && String(b.confirmedAt ?? '').slice(0, 10) === t).length, newCustomersMonth: custs.filter((u: any) => String(u.createdAt ?? '') >= mStart).length, returningMonth: rep.filter((a) => a.some((r: any) => String(r.createdAt).slice(0, 10) >= mStart)).length,
      morning: bs.filter((b: any) => b.status === 'confirmed' && b.eventDate === t && b.slot === 'morning').length, afternoon: bs.filter((b: any) => b.status === 'confirmed' && b.eventDate === t && b.slot === 'afternoon').length, evening: bs.filter((b: any) => b.status === 'confirmed' && b.eventDate === t && b.slot === 'evening').length } };
  const inP = L.filter((b: any) => inR(b.eventDate)); const booked = sumBy(inP, (b) => bval(s, b)), estCost = sumBy(inP, (b) => b.estimatedCost != null ? money(b.estimatedCost) : bspent(s, b));
  const rec = s.pays.filter((p: any) => p.status === 'received'); const collected = sumBy(inP, (b) => paid(s, b.id)), expenses = sumBy(s.exps.filter((e: any) => inR(e.spentOn)), (e) => money(e.amount));
  const pending = sumBy(inP, (b) => Math.max(0, bval(s, b) - paid(s, b.id))); const todayRev = sumBy(rec.filter((p: any) => p.paidOn === t), (p) => money(p.amount)), yest = iso(new Date(Date.now() - 864e5)), prevRev = sumBy(rec.filter((p: any) => p.paidOn === yest), (p) => money(p.amount));
  const actualProfit = r2(collected - expenses);
  const monthly: any[] = []; for (let i = 11; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const k = iso(d).slice(0, 7);
    monthly.push({ month: k, label: d.toLocaleDateString('en-US', { month: 'short' }), revenue: sumBy(rec.filter((p: any) => mkey(p.paidOn) === k), (p) => money(p.amount)), expenses: sumBy(s.exps.filter((e: any) => mkey(e.spentOn) === k), (e) => money(e.amount)),
      bookings: bs.filter((b: any) => b.status !== 'cancelled' && mkey(String(b.confirmedAt ?? b.eventDate)) === k).length, customers: custs.filter((u: any) => mkey(String(u.createdAt ?? '')) === k).length }); }
  const trend: any[] = []; for (let d = new Date(R.from + 'T00:00:00'); iso(d) <= R.to && iso(d) <= t; d.setDate(d.getDate() + 1)) { const k = iso(d); trend.push({ day: k, revenue: sumBy(rec.filter((p: any) => p.paidOn === k), (p) => money(p.amount)) }); }
  const fp: Record<string, any> = {}; rq.filter((r: any) => r.status !== 'cancelled' && inR(r.eventDate)).forEach((r: any) => { const x = (fp[r.foodPref] ??= { pref: r.foodPref, count: 0, guests: 0 }); x.count++; x.guests += r.guestCount; });
  const rs: Record<string, number> = {}; rq.forEach((r: any) => (rs[r.status] = (rs[r.status] ?? 0) + 1));
  const row = (b: any) => { const r = reqOf(s, b.requestId); return { id: b.id, request_id: b.requestId, booking_no: b.bookingNo, event_date: b.eventDate, slot: b.slot, status: b.status, customer_name: r.customerName, function_type: r.functionType, guest_count: r.guestCount, venue_name: r.venueName, food_pref: r.foodPref, total: bval(s, b), paid: paid(s, b.id) }; };
  const sortB = (a: any, c: any) => (a.eventDate + a.slot).localeCompare(c.eventDate + c.slot);
  const upcoming = bs.filter((b: any) => b.status === 'confirmed' && b.eventDate >= t).sort(sortB).slice(0, 6).map(row), todays = bs.filter((b: any) => b.status === 'confirmed' && b.eventDate === t).sort(sortB).map(row);
  const recent = rq.slice().sort((a: any, c: any) => String(c.createdAt).localeCompare(String(a.createdAt))).slice(0, 6).map((r: any) => ({ id: r.id, request_no: r.requestNo, customer_name: r.customerName, function_type: r.functionType, event_date: r.eventDate, guest_count: r.guestCount, status: r.status, food_pref: r.foodPref }));
  const m0 = iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), m1 = iso(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)); const calendar: any[] = [];
  rq.forEach((r: any) => { const b = bookingOfReq(s, r.id), d = b?.eventDate ?? r.eventDate; if (d < m0 || d > m1 || (r.status === 'cancelled' && !b)) return; calendar.push({ date: d, status: calSt(b, r) }); });
  return { range: { ...R, key: q.range ?? 'month' }, generatedAt: now(), counts, finance: { expectedRevenue: booked, confirmedBookingValue: booked, collected, pending, expenses, expectedProfit: r2(booked - estCost), actualProfit, profitMargin: collected > 0 ? r2((actualProfit / collected) * 100) : 0, events: inP.length, collectedPct: booked > 0 ? Math.min(100, r2((collected / booked) * 100)) : 0, todayRevenue: todayRev, todayRevenuePrev: prevRev },
    series: { monthly, trend, foodPref: Object.values(fp), requestStatus: Object.entries(rs).map(([status, count]) => ({ status, count })).sort((a: any, c: any) => c.count - a.count) }, upcoming, todays, recent, calendar,
    definitions: { expectedRevenue: 'Value of confirmed and completed bookings with an event date in the period (unapproved quotations are not counted).', collected: 'Payments actually received against those bookings (voided payments excluded), so collected + pending = expected revenue.', pending: 'Booking value minus payments received, on bookings in the period.',
      expectedProfit: 'Booking value minus estimated event cost. Where no estimate is entered on a booking, costs recorded so far are used.', actualProfit: 'Collected revenue minus recorded expenses (dated in the period).' } };
}
function biInsights(s: St) {
  const L = live(s), t = iso(); const money$ = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
  const ev = L.map((b: any) => { const r = reqOf(s, b.requestId); return { id: b.id, booking_no: b.bookingNo, customer_name: r.customerName, event_date: b.eventDate, revenue: bval(s, b), cost: bspent(s, b), paid: paid(s, b.id), slot: b.slot, status: b.status, guests: r.guestCount }; });
  const wc = ev.filter((e) => e.cost > 0).map((e) => ({ ...e, profit: r2(e.revenue - e.cost), margin: e.revenue > 0 ? r2(((e.revenue - e.cost) / e.revenue) * 100) : 0 })); const best = wc.slice().sort((a, c) => c.profit - a.profit)[0] ?? null, worst = wc.slice().sort((a, c) => a.profit - c.profit)[0] ?? null;
  const mk = (off: number) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + off); return iso(d).slice(0, 7); }; const cnt = (k: string) => s.bookings.filter((b: any) => b.status !== 'cancelled' && mkey(String(b.confirmedAt ?? b.eventDate)) === k).length; const cur = cnt(mk(0)), prev = cnt(mk(-1));
  const byU: Record<number, number> = {}; s.reqs.filter((r: any) => r.status !== 'cancelled').forEach((r: any) => (byU[r.userId] = (byU[r.userId] ?? 0) + 1)); const us = Object.values(byU);
  const pk: Record<string, number> = {}; s.reqs.filter((r: any) => r.status !== 'cancelled' && r.packageId).forEach((r: any) => { const n = s.pkgs.find((p: any) => p.id === r.packageId)?.nameTa; if (n) pk[n] = (pk[n] ?? 0) + 1; });
  const dish: Record<string, any> = {}; L.forEach((b: any) => s.items.filter((i: any) => i.requestId === b.requestId).forEach((i: any) => { const x = (dish[i.nameTa] ??= { name: i.nameTa, food_type: i.foodType, count: 0 }); x.count++; }));
  const fp: Record<string, number> = {}; s.reqs.filter((r: any) => r.status !== 'cancelled').forEach((r: any) => (fp[r.foodPref] = (fp[r.foodPref] ?? 0) + 1));
  const alerts: any[] = []; const byDate: Record<string, any[]> = {}; ev.filter((e) => e.status === 'confirmed' && e.event_date >= t).forEach((e) => (byDate[e.event_date] ??= []).push(e));
  Object.entries(byDate).filter(([, a]) => a.length > 1).sort().slice(0, 5).forEach(([d, a]) => alerts.push({ kind: 'multi', level: 'info', text: `${a.length} events on ${d} (${a.reduce((x, e) => x + e.guests, 0)} guests in total)`, link: `/calendar?date=${d}` }));
  ev.filter((e) => e.event_date < t && e.revenue - e.paid > 0).slice(0, 5).forEach((e) => alerts.push({ kind: 'overdue', level: 'danger', text: `${e.booking_no}: payment overdue — balance ${money$(e.revenue - e.paid)} after the event on ${e.event_date}`, link: `/bookings/${e.id}/workspace` }));
  const in3 = iso(new Date(Date.now() + 3 * 864e5)); ev.filter((e) => e.status === 'confirmed' && e.event_date >= t && e.event_date <= in3).slice(0, 5).forEach((e) => alerts.push({ kind: 'approaching', level: 'warn', text: `${e.booking_no} ${e.customer_name} on ${e.event_date} (${e.slot})${e.revenue - e.paid > 0 ? ` — balance ${money$(e.revenue - e.paid)} not yet paid` : ''}`, link: `/bookings/${e.id}/workspace` }));
  wc.forEach((e) => { if (e.margin < 0) alerts.push({ kind: 'loss', level: 'danger', text: `${e.booking_no} is running at a loss`, link: `/bookings/${e.id}/workspace` }); else if (e.margin < 20) alerts.push({ kind: 'lowmargin', level: 'warn', text: `${e.booking_no}: low profit margin (${e.margin}%)`, link: `/bookings/${e.id}/workspace` }); if (e.cost / e.revenue > 0.7) alerts.push({ kind: 'highexp', level: 'warn', text: `${e.booking_no}: high expense — ${r2((e.cost / e.revenue) * 100)}% of the booking value`, link: `/bookings/${e.id}/workspace` }); });
  return { averageGuests: Math.round(ev.reduce((a, e) => a + e.guests, 0) / Math.max(1, ev.length)), averageBookingValue: r2(ev.reduce((a, e) => a + e.revenue, 0) / Math.max(1, ev.length)), bookings: ev.length, monthlyGrowth: { current: cur, previous: prev, pct: prev > 0 ? r2(((cur - prev) / prev) * 100) : null },
    repeatCustomerPct: us.length ? r2((us.filter((n) => n > 1).length / us.length) * 100) : 0, popularPackages: Object.entries(pk).map(([name, count]) => ({ name, count })).sort((a, c) => c.count - a.count).slice(0, 5), popularDishes: Object.values(dish).sort((a: any, c: any) => c.count - a.count).slice(0, 8),
    foodPref: Object.entries(fp).map(([pref, count]) => ({ pref, count })), mostProfitable: best, leastProfitable: worst && worst !== best ? worst : null, outstanding: r2(ev.reduce((a, e) => a + Math.max(0, e.revenue - e.paid), 0)), alerts, note: 'Profit figures use events that have recorded expenses; events with no expenses yet are not ranked.' };
}
function biDay(s: St, date: string) {
  const events: any[] = []; for (const r of s.reqs) { const b = bookingOfReq(s, r.id), d = b?.eventDate ?? r.eventDate; if (d !== date || (r.status === 'cancelled' && !b)) continue; const qt = quoteOf(s, r.id), v = b ? verOf(s, b) : qt?.versions[qt.versions.length - 1]; const rc = b ? paid(s, b.id) : 0, tot = v ? money(v.grandTotal) : null;
    events.push({ requestId: r.id, requestNo: r.requestNo, bookingId: b?.id ?? null, bookingNo: b?.bookingNo ?? null, customerName: r.customerName, customerPhone: r.customerPhone, functionType: r.functionType, venue: r.venueName, time: b?.slot ?? suggestSlot(r.eventTime) ?? 'morning', eventTime: r.eventTime, slotFixed: !!b, guests: r.guestCount, foodPref: r.foodPref, specialInstructions: r.specialInstructions, status: calSt(b, r),
      quotation: v ? { total: tot, status: v.status, version: v.version } : null, payment: b ? { received: rc, balance: r2(Math.max(0, (tot ?? 0) - rc)) } : null, menu: s.items.filter((i: any) => i.requestId === r.id).map((i: any) => ({ nameTa: i.nameTa, quantity: i.quantity, foodType: i.foodType, extra: i.isExtra })) }); }
  const lv = events.filter((e) => e.bookingId && e.status !== 'cancelled'), act = events.filter((e) => e.status !== 'cancelled');
  return { date, totals: { events: act.length, bookings: lv.length, guests: act.reduce((a, e) => a + e.guests, 0), expectedRevenue: sumBy(lv, (e) => e.quotation?.total ?? 0), collected: sumBy(lv, (e) => e.payment?.received ?? 0), pending: sumBy(lv, (e) => e.payment?.balance ?? 0) }, events };
}
function biPnl(s: St, from: string, to: string) {
  const t = iso(), ev = live(s).filter((b: any) => (b.status === 'completed' || b.eventDate <= t) && b.eventDate >= from && b.eventDate <= to).sort((a: any, c: any) => a.eventDate.localeCompare(c.eventDate));
  const events = ev.map((b: any) => { const r = reqOf(s, b.requestId), revenue = bval(s, b), ac = bspent(s, b), profit = r2(revenue - ac); return { id: b.id, booking_no: b.bookingNo, event_date: b.eventDate, customer_name: r.customerName, function_type: r.functionType, status: b.status, revenue, collected: paid(s, b.id), actual_cost: ac, estimated_cost: b.estimatedCost != null ? money(b.estimatedCost) : null, profit, margin: revenue > 0 ? r2((profit / revenue) * 100) : 0, costKnown: ac > 0 }; });
  const ids = new Set(ev.map((b: any) => b.id)), inR = (d: string) => d >= from && d <= to;
  const direct = sumBy(s.exps.filter((e: any) => e.bookingId && ids.has(e.bookingId) && inR(e.spentOn)), (e) => money(e.amount)), op = sumBy(s.exps.filter((e: any) => !e.bookingId && inR(e.spentOn)), (e) => money(e.amount));
  const revenue = sumBy(events, (e) => e.revenue), gross = r2(revenue - direct), net = r2(gross - op);
  const cat: Record<string, number> = {}; s.exps.filter((e: any) => inR(e.spentOn)).forEach((e: any) => (cat[e.category] = (cat[e.category] ?? 0) + money(e.amount)));
  const byCategory = Object.entries(cat).map(([category, amount]) => ({ category, amount: r2(amount) })).sort((a, c) => c.amount - a.amount);
  const monthly: any[] = []; for (const d = new Date(from.slice(0, 7) + '-01T00:00:00'); iso(d).slice(0, 7) <= to.slice(0, 7); d.setMonth(d.getMonth() + 1)) { const k = iso(d).slice(0, 7);
    const rv = sumBy(events.filter((e) => mkey(e.event_date) === k), (e) => e.revenue), ex = sumBy(s.exps.filter((e: any) => mkey(e.spentOn) === k), (e) => money(e.amount));
    monthly.push({ month: k, revenue: rv, expenses: ex, collected: sumBy(s.pays.filter((p: any) => p.status === 'received' && mkey(p.paidOn) === k), (p) => money(p.amount)), bookings: live(s).filter((b: any) => mkey(b.eventDate) === k).length, profit: r2(rv - ex) }); }
  const inP = live(s).filter((b: any) => inR(b.eventDate)); const conf = sumBy(inP, (b) => bval(s, b)), col = sumBy(inP, (b) => paid(s, b.id)); const f0 = fyOf(new Date(from + 'T00:00:00'));
  return { from, to, label: f0.from === from && f0.to === to ? f0.label : `${from} to ${to}`, summary: { revenue, directCosts: direct, grossProfit: gross, operatingExpenses: op, netProfit: net, margin: revenue > 0 ? r2((net / revenue) * 100) : 0 },
    yearView: { totalBookings: inP.length, confirmedRevenue: conf, collected: col, outstanding: r2(Math.max(0, conf - col)), expenses: sumBy(byCategory, (c) => c.amount), netProfit: net, estimatedCostEntered: sumBy(inP, (b) => money(b.estimatedCost)) }, events, byCategory, monthly,
    notes: ['Revenue is recognised for events that are completed or whose date has been reached.', 'Direct costs are expenses linked to those events; operating expenses are general expenses not linked to a booking.', 'Gross profit = revenue − direct costs. Net profit = gross profit − operating expenses.', 'Event profit uses actual recorded expenses; the planned (estimated) cost is shown separately and never mixed in.'] };
}
async function route(method: string, path: string, q: Record<string, string>, b: any, auth: string, init: RequestInit): Promise<Response> {
  const s = load(); const m1 = /Bearer demo-(\d+)/.exec(auth); const me = m1 ? s.users.find((u: any) => u.id === Number(m1[1]) && u.active !== false) : null; let m: RegExpExecArray | null;

  // ── auth ──
  if (path === '/auth/register' && method === 'POST') {
    if (!/^[6-9]\d{9}$/.test(b.phone ?? '')) return bad('phone', 'Enter a valid 10-digit Indian mobile number');
    if (!b.name || b.name.trim().length < 2) return bad('name', 'Enter your name');
    if (!b.password || b.password.length < 8) return bad('password', 'Password must be at least 8 characters');
    if (s.users.some((u: any) => u.phone === b.phone)) return err(409, 'An account with this mobile number already exists');
    const u = { id: nid(s, 'user') + 1, name: b.name.trim(), phone: b.phone, username: null, email: b.email || null, role: 'customer', pw: b.password, active: true }; s.users.push(u); save(s); return ok(tokens(u), 201);
  }
  if (path === '/auth/login' && method === 'POST') {
    const idf = String(b.phone ?? '').trim(); const u = s.users.find((x: any) => x.phone === idf || (x.username && x.username === idf.toLowerCase()));
    if (!u || u.pw !== b.password || u.active === false) return err(401, 'Incorrect mobile number or password'); u.lastSeen = now(); save(s); return ok(tokens(u));
  }
  if (path === '/auth/refresh') { const id = Number((/(\d+)$/.exec(b.refreshToken ?? '') ?? [])[1]); const u = s.users.find((x: any) => x.id === id); return u ? ok(tokens(u)) : err(401, 'Session expired'); }
  if (path === '/auth/setup-status') return ok({ needsSetup: !s.users.some((u: any) => u.role !== 'customer') });
  if (path === '/auth/setup' && method === 'POST') {
    if (s.users.some((u: any) => u.role !== 'customer')) return err(409, 'Setup is already complete. Please sign in.');
    if (!b.name || String(b.name).trim().length < 2) return bad('name', 'Enter your name');
    if (!/^[6-9]\d{9}$/.test(b.phone ?? '')) return bad('phone', 'Enter a valid 10-digit Indian mobile number');
    const un = String(b.username ?? '').trim().toLowerCase(); if (!/^[a-z0-9._-]{3,30}$/.test(un)) return bad('username', 'Username: 3-30 letters, numbers, dot, dash or underscore');
    if (!b.password || b.password.length < 10) return bad('password', 'Use at least 10 characters');
    if (s.users.some((u: any) => u.phone === b.phone || u.username === un)) return err(409, 'That mobile number or username is already in use');
    const u = { id: nid(s, 'user') + 1, name: String(b.name).trim(), phone: b.phone, username: un, email: null, role: 'super_admin', pw: b.password, active: true, createdAt: now() }; s.users.push(u); save(s); return ok(tokens(u), 201);
  }
  if (path === '/admin/system/summary') { if (!me || me.role !== 'super_admin') return NA();
    return ok({ customers: s.users.filter((u: any) => u.role === 'customer').length, staff: s.users.filter((u: any) => u.role !== 'customer').length, requests: s.reqs.length, bookings: s.bookings.length, payments: s.pays.length, expenses: s.exps.length, dishes: s.dishes.length, phrase: 'FACTORY RESET' }); }
  if (path === '/admin/system/factory-reset' && method === 'POST') { if (!me || me.role !== 'super_admin') return NA();
    if (b.confirm !== 'FACTORY RESET') return err(400, 'Type FACTORY RESET exactly to confirm'); if (b.password !== me.pw) return err(403, 'Incorrect password');
    for (const k of ['users', 'reqs', 'items', 'hist', 'quotes', 'bookings', 'pays', 'exps', 'tasks', 'notes', 'notifs', 'blocked']) s[k] = []; s.wsNotes = {}; s.seq = {}; delete s.biz; save(s);
    return ok({ ok: true, message: 'All customer, staff and booking data was erased. Create the new admin account to continue.' }); }
  if (path === '/auth/logout') return ok({ ok: true });
  if (path === '/auth/me') { if (!me) return err(401, 'Authentication required'); if (method === 'PATCH') { if (b.name) me.name = b.name; save(s); } return ok(pubUser(me)); }
  if (path === '/auth/account' && method === 'PATCH') {
    if (!me) return err(401, 'Authentication required'); if (me.pw !== b.currentPassword) return err(403, 'Current password is incorrect');
    if (!b.newPassword && !b.username) return bad('username', 'Nothing to change');
    if (b.newPassword) { if (isStaff(me) && b.newPassword.length < 10) return bad('newPassword', 'Staff passwords must be at least 10 characters'); if (b.newPassword.length < 8) return bad('newPassword', 'Password must be at least 8 characters'); if (b.newPassword === b.currentPassword) return bad('newPassword', 'Choose a different password'); }
    if (b.username) { if (!isStaff(me)) return err(403, 'Usernames are for staff accounts'); const un = String(b.username).trim().toLowerCase(); if (!/^[a-z][a-z0-9._-]{2,29}$/.test(un)) return bad('username', 'Username: 3–30 characters, start with a letter, use letters, numbers . _ -'); if (s.users.some((u: any) => u.username === un && u.id !== me.id)) return err(409, 'That username is already taken'); me.username = un; }
    if (b.newPassword) me.pw = b.newPassword; save(s); return ok(tokens(me));
  }

  // ── public menu (reads live state so admin edits show up for customers) ──
  const pub = (p: any) => { const c = s.cats.find((x: any) => x.id === p.categoryId); return { ...p, categoryCode: c?.code, categoryName: c?.nameEn }; };
  if (path === '/menu/categories') return ok(s.cats.filter((c: any) => c.active !== false));
  if (path === '/menu/packages') return ok(s.pkgs.filter((p: any) => p.active && (!q.type || p.foodType === q.type) && (!q.category || pub(p).categoryCode === q.category) && (!q.featured || p.featured) && (!q.q || p.nameTa.includes(q.q))).sort((a: any, c: any) => a.sortOrder - c.sortOrder).map(pub));
  if ((m = /^\/menu\/packages\/(\d+)$/.exec(path))) { const p = s.pkgs.find((x: any) => x.id === Number(m![1])); const d = s.det[m[1]]; return p && d ? ok({ ...d, ...pub(p), sections: d.sections }) : err(404, 'Package not found'); }
  if (path === '/menu/dishes') { let l = s.dishes.filter((d: any) => d.active && (!q.type || d.foodType === q.type) && (!q.category || s.cats.find((c: any) => c.id === d.categoryId)?.code === q.category) && (!q.q || d.nameTa.includes(q.q))).map((d: any) => { const c = s.cats.find((x: any) => x.id === d.categoryId); return { ...d, categoryCode: c?.code, categoryName: c?.nameEn }; });
    if (q.popular) l = l.slice().sort((a: any, c: any) => (c.packageCount ?? 0) - (a.packageCount ?? 0)); const o = Number(q.offset ?? 0); return ok(l.slice(o, o + Math.min(Number(q.limit ?? 60), 200))); }

  if (!me) return err(401, 'Authentication required');

  // ── customer: notifications ──
  if (path === '/notifications') return ok(s.notifs.filter((n: any) => n.userId === me.id).slice().reverse());
  if (path === '/notifications/push-token') return ok({ ok: true });
  if (path === '/notifications/read-all') { s.notifs.forEach((n: any) => { if (n.userId === me.id && !n.readAt) n.readAt = now(); }); save(s); return ok({ ok: true }); }
  if ((m = /^\/notifications\/(\d+)\/read$/.exec(path))) { const n = s.notifs.find((x: any) => x.id === Number(m![1]) && x.userId === me.id); if (n) { n.readAt = now(); save(s); } return ok({ ok: true }); }

  // ── customer: requests ──
  if (path === '/requests' && method === 'GET') return ok(s.reqs.filter((r: any) => r.userId === me.id).slice().reverse().map(({ internalNotes, ...r }: any) => r));
  if (path === '/requests' && method === 'POST') {
    if (!b.packageId && !(b.items && b.items.length)) return bad('items', 'Select a package or at least one dish');
    if (!b.eventDate || b.eventDate < iso()) return bad('eventDate', 'Event date cannot be in the past');
    const pk = b.packageId ? s.pkgs.find((p: any) => p.id === b.packageId) : null; let total = pk && pk.price ? pk.price * (pk.priceBasis === 'per_plate' ? b.guestCount : 1) : 0, unpriced = !pk;
    const id = nid(s, 'req') + 100; const items = (b.items ?? []).map((i: any) => { const d = s.dishes.find((x: any) => x.id === i.dishId) ?? {}; if (d.price) total += d.price * i.quantity; else if (i.isExtra || !pk) unpriced = true; return { id: nid(s, 'item'), requestId: id, dishId: i.dishId, nameTa: d.nameTa, foodType: d.foodType, quantity: i.quantity, isExtra: !!i.isExtra, unitPrice: d.price ?? null }; });
    const r = { id, requestNo: no(s, 'REQ'), userId: me.id, status: 'submitted', customerName: b.customerName, customerPhone: b.customerPhone, customerEmail: b.customerEmail ?? null, customerAddress: b.customerAddress ?? null, functionType: b.functionType, eventDate: b.eventDate, eventTime: b.eventTime, venueName: b.venueName, venueAddress: b.venueAddress, guestCount: b.guestCount, foodPref: b.foodPref, packageId: b.packageId ?? null, specialInstructions: b.specialInstructions ?? null, notes: null, estimatedTotal: total || null, estimateNote: unpriced ? 'Some items are priced on quotation.' : 'Estimate only — your final amount is confirmed in the quotation.', internalNotes: null, createdAt: now(), updatedAt: now() };
    s.reqs.push(r); s.items.push(...items); addHist(s, id, 'submitted', null, me.id); notify(s, me.id, 'Request received', `Your request ${r.requestNo} has been received. We will review it and send a quotation.`, id); save(s); return ok(r, 201);
  }
  if ((m = /^\/requests\/(\d+)$/.exec(path)) && method === 'GET') {
    const id = Number(m[1]); const r = reqOf(s, id); if (!r || r.userId !== me.id) return err(404, 'Request not found');
    const { internalNotes, ...safe } = r; const qt = quoteOf(s, id); let quotation: any = null;
    if (qt) { const sent = qt.versions.filter((v: any) => v.status !== 'draft').sort((a: any, c: any) => c.version - a.version); if (sent[0]) quotation = { id: qt.id, quoteNo: qt.quoteNo, ...sent[0], versionsSent: sent.length }; }
    const bk = bookingOfReq(s, id); let ps: any = null;
    if (bk) { const rows = s.pays.filter((p: any) => p.bookingId === bk.id && p.status === 'received').slice().reverse().map((p: any) => ({ id: p.id, receiptNo: p.receiptNo, amount: p.amount, method: p.method, paidOn: p.paidOn })); const pd = paid(s, bk.id), t = money(quotation?.grandTotal); ps = { total: t, paid: pd, balance: r2(t - pd), payments: rows }; }
    return ok({ ...safe, items: s.items.filter((i: any) => i.requestId === id), history: s.hist.filter((h: any) => h.requestId === id), package: r.packageId ? s.pkgs.find((p: any) => p.id === r.packageId) : null, quotation, booking: bk ? { bookingNo: bk.bookingNo, eventDate: bk.eventDate, slot: bk.slot, status: bk.status } : null, paymentSummary: ps });
  }
  if ((m = /^\/requests\/(\d+)\/quotation\/respond$/.exec(path)) && method === 'POST') {
    const id = Number(m[1]); const r = reqOf(s, id); const qt = r && r.userId === me.id ? quoteOf(s, id) : null; const v = qt && curVer(qt); if (!v || v.status === 'draft') return err(404, 'No quotation to respond to');
    if (v.status !== 'sent' || r.status !== 'quote_sent') return err(409, 'This quotation is no longer awaiting your response');
    const ap = b.action === 'approve'; if (!ap && !(b.note && b.note.trim().length >= 3)) return bad('note', 'Please describe the changes you need');
    v.status = ap ? 'approved' : 'changes_requested'; v.respondedAt = now(); v.customerNote = b.note ?? null; qt.status = v.status; r.status = ap ? 'quote_approved' : 'changes_requested'; r.updatedAt = now(); addHist(s, id, r.status, b.note ?? null, me.id); save(s); return ok({ ok: true, status: r.status });
  }
  if ((m = /^\/requests\/(\d+)\/quotation\/pdf-link$/.exec(path)) && method === 'POST') { const id = Number(m[1]); const r = reqOf(s, id); const qt = r && r.userId === me.id ? quoteOf(s, id) : null; const v = qt && curVer(qt); if (!v || v.status === 'draft') return err(404, 'No quotation available'); return ok({ url: blobUrl(quoteDoc(qt, v, r)) }); }
  if ((m = /^\/requests\/(\d+)\/payments\/(\d+)\/receipt-link$/.exec(path)) && method === 'POST') { const r = reqOf(s, Number(m[1])); const p = s.pays.find((x: any) => x.id === Number(m![2]) && x.status === 'received'); const bk = r && r.userId === me.id ? bookingOfReq(s, r.id) : null; if (!p || !bk || p.bookingId !== bk.id) return err(404, 'Receipt not found'); return ok({ url: blobUrl(receiptDoc(s, p)) }); }

  // ───────────── staff area ─────────────
  if (!path.startsWith('/admin')) return err(404, 'Not found');
  if (!isStaff(me)) return NA();
  const P = (perm: string) => (can(me, perm) ? null : NA());
  let g: Response | null;
  const rid = (re: RegExp) => { const x = re.exec(path); return x ? Number(x[1]) : NaN; };

  if (path === '/admin/me') return ok({ id: me.id, role: me.role, name: me.name, username: me.username ?? null, phone: me.phone, permissions: PERMS[me.role] ?? [] });

  // dashboard
  if (path === '/admin/dashboard') { if ((g = P('dashboard.view'))) return g;
    const cnt = (f: (r: any) => boolean) => s.reqs.filter(f).length, today = iso(); const conf = s.bookings.filter((x: any) => x.status === 'confirmed');
    const val = s.bookings.filter((x: any) => ['confirmed', 'completed'].includes(x.status)); const cv = r2(val.reduce((a: number, x: any) => a + money(verOf(s, x)?.grandTotal), 0));
    const rec = r2(s.pays.filter((p: any) => p.status === 'received' && val.some((x: any) => x.id === p.bookingId)).reduce((a: number, p: any) => a + money(p.amount), 0));
    const months: any[] = []; for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const mm = iso(d).slice(0, 7); const bs = val.filter((x: any) => x.eventDate.slice(0, 7) === mm); months.push({ month: mm, value: r2(bs.reduce((a: number, x: any) => a + money(verOf(s, x)?.grandTotal), 0)), bookings: bs.length }); }
    const bySt: any = {}; s.reqs.forEach((r: any) => (bySt[r.status] = (bySt[r.status] ?? 0) + 1));
    const bkRow = (x: any) => { const r = reqOf(s, x.requestId); return { id: x.id, booking_no: x.bookingNo, event_date: x.eventDate, slot: x.slot, customer_name: r.customerName, function_type: r.functionType, guest_count: r.guestCount, venue_name: r.venueName, total: money(verOf(s, x)?.grandTotal) }; };
    return ok({ kpis: { newRequests: cnt((r) => r.status === 'submitted'), pendingQuotes: cnt((r) => ['submitted', 'under_review', 'changes_requested'].includes(r.status)), approvedQuotes: cnt((r) => r.status === 'quote_approved'), confirmedBookings: cnt((r) => r.status === 'confirmed'), upcomingEvents: conf.filter((x: any) => x.eventDate >= today).length, todaysEvents: conf.filter((x: any) => x.eventDate === today).length, confirmedValue: cv, received: rec, balanceDue: r2(cv - rec) },
      note: 'Received = payments recorded by the accounts team (voided payments excluded). Balance due = confirmed booking value minus received.', monthly: months, byStatus: Object.entries(bySt).map(([status, count]) => ({ status, count })).sort((a: any, c: any) => c.count - a.count),
      recentRequests: s.reqs.slice().reverse().slice(0, 6).map((r: any) => ({ id: r.id, request_no: r.requestNo, customer_name: r.customerName, function_type: r.functionType, event_date: r.eventDate, guest_count: r.guestCount, status: r.status, created_at: r.createdAt })),
      recentBookings: conf.slice().reverse().slice(0, 6).map(bkRow), upcoming: conf.filter((x: any) => x.eventDate >= today).sort((a: any, c: any) => (a.eventDate + a.slot).localeCompare(c.eventDate + c.slot)).slice(0, 8).map(bkRow) }); }

  if (path === '/admin/settings/business' && method === 'GET') { if (!isStaff(me)) return NA(); return ok(bizOf()); }
  if (path === '/admin/settings/business' && method === 'PUT') { if ((g = P('settings.manage'))) return g; if (b.name !== undefined && String(b.name).trim().length < 2) return err(422, 'Business name is required'); if (b.email && !/^\S+@\S+\.\S+$/.test(String(b.email).trim())) return err(422, 'Enter a valid business e-mail');
    const cur = bizOf(); for (const k of Object.keys(DEFBIZ)) if (typeof b[k] === 'string') cur[k] = b[k].trim(); s.biz = cur; save(s); return ok(cur); }
  if ((m = /^\/admin\/bookings\/(\d+)\/invoice(\/share|\/email)?$/.exec(path))) { if ((g = P('payments.view'))) return g; const bk = s.bookings.find((x: any) => x.id === Number(m![1])); if (!bk) return err(404, 'Booking not found'); if (bk.status !== 'completed') return err(409, 'The invoice is available once the event is marked completed.');
    const r = reqOf(s, bk.requestId), v = verOf(s, bk), u = s.users.find((x: any) => x.id === r.userId), pd = paid(s, bk.id), tot = money(v.grandTotal);
    if (!m[2]) return res(200, invoiceDoc(s, bk), { 'Content-Type': 'text/html' });
    if (m[2] === '/email') { if (method !== 'POST') return err(405, 'Method not allowed'); const to = (b.to ?? u?.email ?? '').trim(); return ok({ to: (to && /^\S+@\S+\.\S+$/.test(to) ? to : 'customer@example.com') + ' (preview only — nothing is really e-mailed from this page)' }); }
    const url = blobUrl(invoiceDoc(s, bk)), ph = String(r.customerPhone).replace(/\D/g, ''), wn = ph.length === 10 ? '91' + ph : ph, bal = Math.max(0, tot - pd);
    const message = `Dear ${r.customerName}, thank you for choosing ${bizOf().name}! Your invoice ${invNo(bk)} is ready. Total ₹${tot.toLocaleString('en-IN')}, received ₹${pd.toLocaleString('en-IN')}, ${bal > 0 ? 'balance due ₹' + bal.toLocaleString('en-IN') : 'fully paid'}. View / download the PDF (valid 7 days): ${url}`;
    return ok({ url, message, invoiceNo: invNo(bk), total: tot, paid: pd, balance: bal, whatsapp: `https://wa.me/${wn}?text=${encodeURIComponent(message)}`, sms: `sms:${r.customerPhone}?body=${encodeURIComponent(message)}`, email: u?.email ?? null, emailConfigured: false, validDays: 7 }); }
  if ((m = /^\/requests\/(\d+)\/invoice-link$/.exec(path)) && method === 'POST') { const r = reqOf(s, Number(m[1])); const bk = r && r.userId === me.id ? bookingOfReq(s, r.id) : null; if (!bk || bk.status !== 'completed') return err(404, 'Your invoice is available once the event is completed.'); return ok({ url: blobUrl(invoiceDoc(s, bk)) }); }
  if ((m = /^\/admin\/quotations\/(\d+)\/share$/.exec(path))) { if ((g = P('quotes.manage'))) return g; const qt = s.quotes.find((x: any) => x.id === Number(m![1])); if (!qt) return err(404, 'Not found'); const v = curVer(qt); if (!v || v.status === 'draft') return err(409, 'Send the quotation to the customer first, then share it.');
    const r = reqOf(s, qt.requestId), u = s.users.find((x: any) => x.id === r.userId), url = blobUrl(quoteDoc(qt, v, r)); const ph = String(r.customerPhone).replace(/\D/g, ''), wn = ph.length === 10 ? '91' + ph : ph;
    const message = `Dear ${r.customerName}, your catering quotation ${qt.quoteNo} (v${v.version}) from Kannan A to Z Catering for ${r.guestCount} guests is ready. Total ₹${money(v.grandTotal).toLocaleString('en-IN')}. View / download the PDF (valid 7 days): ${url}\nPlease approve it in the app.`;
    return ok({ url, message, whatsapp: `https://wa.me/${wn}?text=${encodeURIComponent(message)}`, sms: `sms:${r.customerPhone}?body=${encodeURIComponent(message)}`, email: u?.email ?? null, emailConfigured: false, validDays: 7 }); }
  if ((m = /^\/admin\/quotations\/(\d+)\/email$/.exec(path)) && method === 'POST') { if ((g = P('quotes.manage'))) return g; const qt = s.quotes.find((x: any) => x.id === Number(m![1])); if (!qt) return err(404, 'Not found'); const r = reqOf(s, qt.requestId), u = s.users.find((x: any) => x.id === r.userId), to = (b.to ?? u?.email ?? '').trim();
    return ok({ to: (to && /^\S+@\S+\.\S+$/.test(to) ? to : 'customer@example.com') + ' (preview only — nothing is really e-mailed from this page)' }); }
  // business intelligence
  if (path === '/admin/bi/welcome') { if (!isStaff(me)) return NA(); const since = q.since && !isNaN(+new Date(q.since)) ? new Date(q.since) : new Date(Date.now() - 7 * 864e5); const t = iso(new Date());
    const cnt = (st: string[]) => s.reqs.filter((r: any) => st.includes(r.status)).length;
    const latest = s.reqs.filter((r: any) => ['submitted', 'under_review', 'changes_requested', 'quote_approved'].includes(r.status)).sort((a: any, b2: any) => String(b2.createdAt).localeCompare(String(a.createdAt))).slice(0, 5).map((r: any) => ({ id: r.id, request_no: r.requestNo, customer_name: r.customerName, function_type: r.functionType, event_date: r.eventDate, guest_count: r.guestCount, status: r.status, created_at: r.createdAt }));
    return ok({ since, newRequests: s.reqs.filter((r: any) => new Date(r.createdAt) > since).length, pending: cnt(['submitted', 'under_review', 'changes_requested']), awaitingCustomer: cnt(['quote_sent']), approved: cnt(['quote_approved']), changes: cnt(['changes_requested']),
      newBookings: s.bookings.filter((x: any) => x.status !== 'cancelled' && x.confirmedAt && new Date(x.confirmedAt) > since).length, todayEvents: s.bookings.filter((x: any) => x.eventDate === t && x.status === 'confirmed').length, latest }); }
  if (path === '/admin/bi/dashboard') { if ((g = P('dashboard.view'))) return g; if (q.range && !['today', 'week', 'month', 'fy', 'custom'].includes(q.range)) return err(400, 'Invalid range'); return ok(biDashboard(s, q)); }
  if (path === '/admin/bi/insights') { if ((g = P('dashboard.view'))) return g; return ok(biInsights(s)); }
  if (path === '/admin/bi/day') { if ((g = P('calendar.view'))) return g; if (!/^\d{4}-\d{2}-\d{2}$/.test(q.date ?? '')) return err(400, 'date (YYYY-MM-DD) required'); return ok(biDay(s, q.date)); }
  if (path === '/admin/bi/pnl') { if ((g = P('reports.view'))) return g; const f = fyOf(new Date()); return ok(biPnl(s, q.from ?? f.from, q.to ?? f.to)); }
  if ((m = /^\/admin\/bi\/event\/(\d+)$/.exec(path))) { if ((g = P('reports.view'))) return g; const bk = s.bookings.find((x: any) => x.id === Number(m![1])); if (!bk) return err(404, 'Booking not found'); const rev = bval(s, bk), ex = s.exps.filter((e: any) => e.bookingId === bk.id).sort((a: any, c: any) => a.spentOn.localeCompare(c.spentOn)), act = bspent(s, bk), pf = r2(rev - act), col = paid(s, bk.id), est = bk.estimatedCost != null ? money(bk.estimatedCost) : null;
    return ok({ bookingNo: bk.bookingNo, status: bk.status, revenue: rev, collected: col, balance: r2(Math.max(0, rev - col)), estimatedCost: est, actualCost: act, expectedProfit: est != null ? r2(rev - est) : null, actualProfit: pf, margin: rev > 0 ? r2((pf / rev) * 100) : 0, costVariance: est != null ? r2(act - est) : null, expenses: ex.map((e: any) => ({ id: e.id, category: e.category, amount: money(e.amount), spent_on: e.spentOn, payment_method: e.paymentMethod ?? null, vendor: e.vendor, note: e.note })) }); }
  if ((m = /^\/admin\/bookings\/(\d+)\/estimate$/.exec(path)) && method === 'PUT') { if ((g = P('expenses.manage'))) return g; const bk = s.bookings.find((x: any) => x.id === Number(m![1])); if (!bk) return err(404, 'Booking not found'); bk.estimatedCost = b.estimatedCost == null ? null : String(b.estimatedCost); save(s); return ok({ ok: true }); }

  // requests
  if (path === '/admin/requests' && method === 'GET') { if ((g = P('requests.view'))) return g; const t = (q.q ?? '').toLowerCase();
    return ok(s.reqs.filter((r: any) => (!q.status || r.status === q.status) && (!q.from || r.eventDate >= q.from) && (!q.to || r.eventDate <= q.to) && (!t || r.customerPhone.includes(t) || r.customerName.toLowerCase().includes(t) || r.requestNo.toLowerCase().includes(t))).slice().reverse().map((r: any) => ({ ...r, packageName: r.packageId ? s.pkgs.find((p: any) => p.id === r.packageId)?.nameTa ?? null : null, menu: s.items.filter((i: any) => i.requestId === r.id).map((i: any) => ({ nameTa: i.nameTa, quantity: i.quantity, foodType: i.foodType, extra: i.isExtra })) }))); }
  if ((m = /^\/admin\/requests\/(\d+)$/.exec(path))) { const id = Number(m[1]); const r = reqOf(s, id);
    if (method === 'GET') { if ((g = P('requests.view'))) return g; if (!r) return err(404, 'Request not found'); const qt = quoteOf(s, id); return ok({ ...r, suggestedSlot: suggestSlot(r.eventTime), items: s.items.filter((i: any) => i.requestId === id), history: s.hist.filter((h: any) => h.requestId === id), package: r.packageId ? s.pkgs.find((p: any) => p.id === r.packageId) : null, quotation: qt ? { ...qt, versions: qt.versions } : null, booking: bookingOfReq(s, id) ?? null }); }
    if (method === 'PATCH') { if ((g = P('requests.manage'))) return g; if (!r) return err(404, 'Request not found');
      if (b.internalNotes !== undefined) r.internalNotes = b.internalNotes;
      if (b.status) { if (['confirmed', 'completed'].includes(r.status)) return err(409, 'Confirmed bookings must be cancelled from Bookings'); r.status = b.status; addHist(s, id, b.status, b.cancelReason ?? null, me.id); if (b.status === 'cancelled') notify(s, r.userId, 'Request cancelled', `Your request ${r.requestNo} has been cancelled.`, id); }
      r.updatedAt = now(); save(s); return ok(r); } }
  if ((m = /^\/admin\/requests\/(\d+)\/items$/.exec(path)) && method === 'PUT') { if ((g = P('requests.manage'))) return g; const id = Number(m[1]); const r = reqOf(s, id); if (!r) return err(404, 'Request not found'); if (['confirmed', 'completed', 'cancelled'].includes(r.status)) return err(409, 'This request can no longer be edited');
    const its: any[] = []; for (const i of b.items ?? []) { const d = s.dishes.find((x: any) => x.id === i.dishId); if (!d) return err(422, 'One or more dishes do not exist'); its.push({ id: nid(s, 'item'), requestId: id, dishId: d.id, nameTa: d.nameTa, foodType: d.foodType, quantity: i.quantity, isExtra: i.isExtra !== false, unitPrice: d.price ?? null }); }
    s.items = s.items.filter((i: any) => i.requestId !== id).concat(its); if (b.packageId !== undefined) r.packageId = b.packageId; save(s); return ok({ ok: true }); }

  // quotations
  if ((m = /^\/admin\/requests\/(\d+)\/quotation$/.exec(path)) && method === 'POST') { if ((g = P('quotes.manage'))) return g; const id = Number(m[1]); const r = reqOf(s, id); if (!r) return err(404, 'Request not found');
    if (['confirmed', 'completed', 'cancelled'].includes(r.status)) return err(409, 'This request is closed'); if (quoteOf(s, id)) return err(409, 'A quotation already exists for this request');
    const pkg = r.packageId ? s.pkgs.find((p: any) => p.id === r.packageId) : null; const fixed = pkg?.priceBasis === 'fixed';
    const inp = quoteInput.parse({ pricingMode: pkg ? (fixed ? 'fixed_package' : 'per_plate') : 'custom', rate: pkg?.price ? Number(pkg.price) : 0, guests: r.guestCount, terms: 'Advance is required to confirm the booking. Menu and rates are valid until the date shown. Final guest count to be confirmed 3 days before the event.', advanceType: 'percent', advanceValue: 50 });
    const qt: any = { id: nid(s, 'quote'), quoteNo: no(s, 'QT'), requestId: id, currentVersion: 1, status: 'draft', createdAt: now(), versions: [] }; qt.versions.push(mkVer(s, qt, 1, inp, snapshot(s, id), pkg?.nameTa ?? null)); s.quotes.push(qt);
    if (r.status === 'submitted') { r.status = 'under_review'; addHist(s, id, 'under_review', null, me.id); } save(s); return ok({ q: { ...qt, versions: undefined }, v: qt.versions[0] }, 201); }
  if ((m = /^\/admin\/quotations\/(\d+)$/.exec(path)) && method === 'GET') { if ((g = P('quotes.manage'))) return g; const qt = s.quotes.find((x: any) => x.id === Number(m![1])); return qt ? ok(qt) : err(404, 'Not found'); }
  if ((m = /^\/admin\/quotations\/(\d+)\/(draft|send|revise|pdf)$/.exec(path))) { if ((g = P('quotes.manage'))) return g; const qt = s.quotes.find((x: any) => x.id === Number(m![1])); if (!qt) return err(404, 'Not found'); const v = curVer(qt), r = reqOf(s, qt.requestId); const act = m[2];
    if (act === 'pdf') { const ver = qt.versions.find((x: any) => x.version === Number(q.version ?? qt.currentVersion)); return ver ? res(200, quoteDoc(qt, ver, r), { 'Content-Type': 'text/html' }) : err(404, 'Version not found'); }
    if (act === 'draft' && method === 'PUT') { if (v.status !== 'draft') return err(409, 'This version was already sent and cannot be edited. Create a revision.'); const p = quoteInput.safeParse(b); if (!p.success) return err(400, 'Validation failed: ' + p.error.issues.map((i) => i.message).join('; ')); Object.assign(v, verFields(p.data), { menuSnapshot: snapshot(s, qt.requestId) }); save(s); return ok(v); }
    if (act === 'send' && method === 'POST') { if (v.status !== 'draft') return err(409, 'Already sent'); if (money(v.grandTotal) <= 0) return err(422, 'Quotation total must be greater than zero before sending'); if (['confirmed', 'completed', 'cancelled'].includes(r.status)) return err(409, 'This request is closed');
      v.status = 'sent'; v.sentAt = now(); qt.status = 'sent'; r.status = 'quote_sent'; r.updatedAt = now(); addHist(s, r.id, 'quote_sent', `Quotation ${qt.quoteNo} v${v.version}`, me.id); notify(s, r.userId, 'Your quotation is ready', `Quotation ${qt.quoteNo} (v${v.version}) for ${r.requestNo} is ready to review.`, r.id); save(s); return ok(v); }
    if (act === 'revise' && method === 'POST') { if (v.status === 'draft') return err(409, 'The current version is still a draft'); if (v.status === 'approved') return err(409, 'An approved quotation cannot be revised'); if (['confirmed', 'completed', 'cancelled'].includes(r.status)) return err(409, 'This request is closed');
      const nv = { ...JSON.parse(JSON.stringify(v)), id: nid(s, 'ver'), version: v.version + 1, status: 'draft', sentAt: null, respondedAt: null, customerNote: null, createdAt: now(), menuSnapshot: snapshot(s, qt.requestId) }; qt.versions.push(nv); qt.currentVersion = nv.version; qt.status = 'draft'; save(s); return ok(nv, 201); } }

  // bookings
  if ((m = /^\/admin\/requests\/(\d+)\/confirm$/.exec(path)) && method === 'POST') { if ((g = P('bookings.manage'))) return g; const id = Number(m[1]); const r = reqOf(s, id); if (!r) return err(404, 'Request not found');
    if (!['morning', 'afternoon', 'evening'].includes(b.slot)) return bad('slot', 'Choose a slot'); const d = b.eventDate ?? r.eventDate;
    if (r.status !== 'quote_approved') return err(409, 'Only requests with an approved quotation can be confirmed'); const qt = quoteOf(s, id); const v = qt?.versions.find((x: any) => x.status === 'approved'); if (!v) return err(409, 'No approved quotation version found');
    const c = slotCheck(s, d, b.slot); if (!c.ok) return err(409, c.reason);
    const bk = { id: nid(s, 'bk'), bookingNo: no(s, 'BK'), requestId: id, quotationVersionId: v.id, eventDate: d, slot: b.slot, status: 'confirmed', confirmedBy: me.id, confirmedAt: now(), cancelledReason: null, workspaceNotes: null, createdAt: now() };
    s.bookings.push(bk); r.status = 'confirmed'; r.eventDate = d; r.updatedAt = now(); addHist(s, id, 'confirmed', `${bk.bookingNo} • ${b.slot}`, me.id); notify(s, r.userId, 'Booking confirmed', `Your event on ${d} (${b.slot}) is confirmed. Booking ${bk.bookingNo}.`, id); save(s); return ok(bk, 201); }
  if (path === '/admin/bookings' && method === 'GET') { if ((g = P('calendar.view'))) return g;
    return ok(s.bookings.filter((x: any) => (!q.status || x.status === q.status) && (!q.from || x.eventDate >= q.from) && (!q.to || x.eventDate <= q.to)).sort((a: any, c: any) => (a.eventDate + a.slot).localeCompare(c.eventDate + c.slot)).map((x: any) => { const r = reqOf(s, x.requestId), v = verOf(s, x);
      return { id: x.id, bookingNo: x.bookingNo, requestId: x.requestId, eventDate: x.eventDate, slot: x.slot, status: x.status, customerName: r.customerName, customerPhone: r.customerPhone, functionType: r.functionType, guestCount: r.guestCount, venueName: r.venueName, grandTotal: v?.grandTotal ?? null, balanceAmount: v?.balanceAmount ?? null, foodPref: r.foodPref, eventTime: r.eventTime, paid: paid(s, x.id), menu: s.items.filter((i: any) => i.requestId === x.requestId).map((i: any) => ({ nameTa: i.nameTa, quantity: i.quantity, foodType: i.foodType })) }; })); }
  if ((m = /^\/admin\/bookings\/(\d+)\/(cancel|complete)$/.exec(path)) && method === 'POST') { if ((g = P('bookings.manage'))) return g; const bk = s.bookings.find((x: any) => x.id === Number(m![1])); if (!bk) return err(404, 'Not found'); const r = reqOf(s, bk.requestId);
    if (bk.status !== 'confirmed') return err(409, m[2] === 'cancel' ? 'Only confirmed bookings can be cancelled' : 'Only confirmed bookings can be completed');
    if (m[2] === 'cancel') { if (!b.reason || b.reason.trim().length < 3) return bad('reason', 'Give a reason'); bk.status = 'cancelled'; bk.cancelledReason = b.reason; r.status = 'cancelled'; addHist(s, r.id, 'cancelled', b.reason, me.id); notify(s, r.userId, 'Booking cancelled', `Booking ${bk.bookingNo} was cancelled. ${b.reason}`, r.id); }
    else { bk.status = 'completed'; r.status = 'completed'; addHist(s, r.id, 'completed', null, me.id); notify(s, r.userId, 'Your invoice is ready', `Your event ${bk.bookingNo} is completed. Thank you! Your invoice is ready — open it in the app (Bookings) to view or download the PDF.`, r.id); } r.updatedAt = now(); save(s); return ok({ ok: true, bookingId: bk.id }); }

  // calendar
  if (path === '/admin/calendar') { if ((g = P('calendar.view'))) return g; if (!q.from || !q.to) return err(400, 'from and to (YYYY-MM-DD) are required');
    const events: any[] = []; for (const r of s.reqs) { const bk = bookingOfReq(s, r.id); const date = bk?.eventDate ?? r.eventDate; if (date < q.from || date > q.to) continue; if (r.status === 'cancelled' && !bk) continue;
      const st = bk?.status === 'completed' ? 'completed' : bk?.status === 'cancelled' || r.status === 'cancelled' ? 'cancelled' : bk?.status === 'confirmed' ? 'confirmed' : r.status === 'quote_approved' ? 'approved' : ['quote_sent', 'changes_requested'].includes(r.status) ? 'quote_sent' : 'request_pending';
      events.push({ requestId: r.id, requestNo: r.requestNo, bookingId: bk?.id ?? null, bookingNo: bk?.bookingNo ?? null, date, slot: bk?.slot ?? suggestSlot(r.eventTime) ?? 'morning', slotFixed: !!bk, status: st, customerName: r.customerName, customerPhone: r.customerPhone, functionType: r.functionType, guests: r.guestCount, venue: r.venueName }); }
    return ok({ events, blocked: s.blocked.filter((x: any) => x.date >= q.from && x.date <= q.to), slots: s.slots }); }
  if (path === '/admin/availability') { if ((g = P('calendar.view'))) return g; if (!q.date) return err(400, 'date required'); return ok(s.slots.map((x: any) => { const c = slotCheck(s, q.date, x.slot); return { slot: x.slot, label: x.label, startTime: x.startTime, endTime: x.endTime, available: c.ok, reason: c.reason }; })); }
  if (path === '/admin/tamil-calendar') { if ((g = P('calendar.view'))) return g; const y = Number(q.year), mo = Number(q.month); if (!(y >= 1950 && y <= 2100 && mo >= 1 && mo <= 12)) return err(400, 'year and month required');
    return ok({ note: 'Computed from astronomical positions for Chennai (Lahiri ayanamsa). A planning aid — confirm auspicious timings with your priest.', days: tamilMonthGrid(y, mo) }); }

  // settings
  if (path === '/admin/settings/slots' && method === 'GET') { if ((g = P('calendar.view'))) return g; return ok(s.slots); }
  if ((m = /^\/admin\/settings\/slots\/(\w+)$/.exec(path)) && method === 'PUT') { if ((g = P('settings.manage'))) return g; const sl = s.slots.find((x: any) => x.slot === m![1]); if (!sl) return err(400, 'Unknown slot'); Object.assign(sl, { label: b.label, startTime: b.startTime, endTime: b.endTime, maxEvents: b.maxEvents, active: b.active }); save(s); return ok(sl); }
  if (path === '/admin/settings/blocked-dates' && method === 'GET') { if ((g = P('calendar.view'))) return g; return ok(s.blocked.slice().sort((a: any, c: any) => a.date.localeCompare(c.date))); }
  if (path === '/admin/settings/blocked-dates' && method === 'POST') { if ((g = P('settings.manage'))) return g; const x = { id: nid(s, 'blk'), date: b.date, slot: b.slot ?? null, reason: b.reason ?? null, createdBy: me.id }; s.blocked.push(x); save(s); return ok(x, 201); }
  if ((m = /^\/admin\/settings\/blocked-dates\/(\d+)$/.exec(path)) && method === 'DELETE') { if ((g = P('settings.manage'))) return g; s.blocked = s.blocked.filter((x: any) => x.id !== Number(m![1])); save(s); return ok({ ok: true }); }

  // CRM
  // ── customer management (mirrors backend/src/routes/admin/crm.ts) ──
  if (path.startsWith('/admin/crm/')) {
    const todayS = iso(), custs = () => s.users.filter((u: any) => u.role === 'customer');
    const led = (u: any) => s.bookings.filter((x: any) => reqOf(s, x.requestId)?.userId === u.id).map((x: any) => { const total = bval(s, x), pd = paid(s, x.id), liveB = ['confirmed', 'completed'].includes(x.status), balance = liveB ? r2(Math.max(0, total - pd)) : 0; const r = reqOf(s, x.requestId);
      return { id: x.id, booking_no: x.bookingNo, event_date: x.eventDate, slot: x.slot, status: x.status, request_id: r.id, request_no: r.requestNo, function_type: r.functionType, guest_count: r.guestCount, total, paid: pd, balance, overdue: liveB && balance > 0 && x.eventDate < todayS }; }).sort((a: any, c: any) => c.event_date.localeCompare(a.event_date));
    const money2 = (u: any) => { const l = led(u).filter((x: any) => ['confirmed', 'completed'].includes(x.status)); return { bookings: l.length, business: sumBy(l, (x) => x.total), paid: sumBy(l, (x) => x.paid), due: sumBy(l, (x) => x.balance), overdue: sumBy(l.filter((x: any) => x.overdue), (x) => x.balance) }; };
    const day = (u: any) => u.lastSeen ? (Date.now() - new Date(u.lastSeen).getTime()) / 864e5 : 1e9;
    if (path === '/admin/crm/summary') { if ((g = P('crm.view'))) return g; const cs = custs(), ms = cs.map(money2), ym = now().slice(0, 7);
      return ok({ total: cs.length, active_accounts: cs.filter((u: any) => u.active !== false).length, blocked: cs.filter((u: any) => u.active === false).length, active_30d: cs.filter((u: any) => day(u) <= 30).length, active_7d: cs.filter((u: any) => day(u) <= 7).length,
        new_this_month: cs.filter((u: any) => String(u.createdAt ?? now()).slice(0, 7) === ym).length, repeat_customers: ms.filter((x: any) => x.bookings > 1).length, with_overdue: ms.filter((x: any) => x.overdue > 0).length,
        business: sumBy(ms, (x) => x.business), collected: sumBy(ms, (x) => x.paid), due: sumBy(ms, (x) => x.due), overdue: sumBy(ms, (x) => x.overdue) }); }
    if (path === '/admin/crm/list') { if ((g = P('crm.view'))) return g; const t = (q.q ?? '').trim().toLowerCase(), dg = t.replace(/\D/g, ''), st = q.status ?? 'all';
      let rows = custs().map((u: any) => ({ id: u.id, name: u.name, phone: u.phone, username: u.username ?? null, email: u.email ?? null, active: u.active !== false, created_at: u.createdAt ?? now(), last_seen: u.lastSeen ?? null, locked_until: null, requests: s.reqs.filter((r: any) => r.userId === u.id).length, ...money2(u) }));
      rows = rows.filter((x: any) => (!t || x.name.toLowerCase().includes(t) || x.phone.includes(dg || '@@') || (x.username ?? '').includes(t) || (x.email ?? '').toLowerCase().includes(t)) && (st === 'all' || (st === 'active' && x.active) || (st === 'blocked' && !x.active) || (st === 'overdue' && x.overdue > 0) || (st === 'repeat' && x.bookings > 1) || (st === 'new' && Date.now() - new Date(x.created_at).getTime() < 30 * 864e5) || (st === 'inactive30' && (!x.last_seen || Date.now() - new Date(x.last_seen).getTime() > 30 * 864e5))));
      const key: any = { business: (x: any) => -x.business, overdue: (x: any) => -x.overdue, seen: (x: any) => -(x.last_seen ? +new Date(x.last_seen) : 0), recent: (x: any) => -x.id }; const k = key[q.sort ?? 'recent'];
      return ok(q.sort === 'name' ? rows.sort((a: any, c: any) => a.name.localeCompare(c.name)) : rows.sort((a: any, c: any) => k(a) - k(c))); }
    if ((m = /^\/admin\/crm\/(\d+)$/.exec(path)) && method === 'GET') { if ((g = P('crm.view'))) return g; const u = custs().find((x: any) => x.id === Number(m![1])); if (!u) return err(404, 'Customer not found'); const bl = led(u), mm = money2(u);
      return ok({ id: u.id, name: u.name, phone: u.phone, username: u.username ?? null, email: u.email ?? null, active: u.active !== false, created_at: u.createdAt ?? now(), locked_until: null, failed_logins: 0, last_seen: u.lastSeen ?? null, open_sessions: u.lastSeen ? 1 : 0,
        requests: s.reqs.filter((r: any) => r.userId === u.id).slice().reverse().map((r: any) => ({ id: r.id, request_no: r.requestNo, status: r.status, function_type: r.functionType, event_date: r.eventDate, guest_count: r.guestCount, created_at: r.createdAt ?? now() })), bookings: bl,
        payments: s.pays.filter((p: any) => bl.some((x: any) => x.id === p.bookingId)).map((p: any) => ({ id: p.id, receipt_no: p.receiptNo, amount: money(p.amount), method: p.method, paid_on: p.paidOn, status: p.status, booking_no: bl.find((x: any) => x.id === p.bookingId).booking_no })).sort((a: any, c: any) => c.paid_on.localeCompare(a.paid_on)),
        activity: (u.log ?? []).slice().reverse(), totals: { requests: s.reqs.filter((r: any) => r.userId === u.id).length, bookings: mm.bookings, business: mm.business, paid: mm.paid, due: mm.due, overdue: mm.overdue } }); }
    if ((m = /^\/admin\/crm\/(\d+)\/(reset-password|active|unlock|sign-out)$/.exec(path)) && method === 'POST') { if ((g = P('crm.manage'))) return g; if (!['super_admin', 'admin'].includes(me.role)) return err(403, 'Only an Admin or Super Admin can change customer accounts');
      const u = custs().find((x: any) => x.id === Number(m![1])); if (!u) return err(404, 'Customer not found'); const log = (a: string) => { (u.log = u.log ?? []).push({ action: a, created_at: now() }); };
      if (m[2] === 'reset-password') { if (b.newPassword !== undefined && String(b.newPassword).length < 8) return bad('newPassword', 'Password must be at least 8 characters'); const pw = b.newPassword ?? 'Temp' + Math.random().toString(36).slice(2, 8) + '#7'; u.pw = pw; u.lastSeen = u.lastSeen; log('crm.reset_password'); save(s); return ok({ ok: true, password: b.newPassword ? undefined : pw }); }
      if (m[2] === 'active') { u.active = !!b.active; log(b.active ? 'crm.activate' : 'crm.deactivate'); save(s); return ok({ ok: true, active: u.active }); }
      log(m[2] === 'unlock' ? 'crm.unlock' : 'crm.sign_out'); save(s); return ok({ ok: true }); }
    if ((m = /^\/admin\/crm\/(\d+)$/.exec(path)) && method === 'PATCH') { if ((g = P('crm.manage'))) return g; if (!['super_admin', 'admin'].includes(me.role)) return err(403, 'Only an Admin or Super Admin can change customer accounts');
      const u = custs().find((x: any) => x.id === Number(m![1])); if (!u) return err(404, 'Customer not found');
      if (b.phone !== undefined) { if (!/^[6-9]\d{9}$/.test(b.phone)) return bad('phone', 'Enter a valid 10-digit Indian mobile number'); if (s.users.some((x: any) => x.id !== u.id && x.phone === b.phone)) return err(409, 'That mobile number or username is already in use'); }
      if (b.username) { const un = String(b.username).trim().toLowerCase(); if (!/^[a-z][a-z0-9._-]{2,29}$/.test(un)) return bad('username', 'Username: 3-30 characters, start with a letter, use letters, numbers . _ -'); if (s.users.some((x: any) => x.id !== u.id && (x.username === un || x.phone === un))) return err(409, 'That mobile number or username is already in use'); b.username = un; }
      if (b.name !== undefined && String(b.name).trim().length < 2) return bad('name', 'Enter a name');
      for (const k of ['name', 'phone']) if (b[k] !== undefined) u[k] = String(b[k]).trim(); if (b.email !== undefined) u.email = b.email || null; if (b.username !== undefined) u.username = b.username || null; (u.log = u.log ?? []).push({ action: 'crm.update', created_at: now() }); save(s); return ok({ ok: true }); }
    return err(404, 'Not found');
  }
  if (path === '/admin/customers' && method === 'GET') { if ((g = P('crm.view'))) return g; const t = (q.q ?? '').trim().toLowerCase(), dg = t.replace(/\D/g, '');
    return ok(s.users.filter((u: any) => u.role === 'customer' && (!t || u.phone.includes(dg || '@@') || u.name.toLowerCase().includes(t))).sort((a: any, c: any) => Number(c.phone === dg) - Number(a.phone === dg) || c.id - a.id).map((u: any) => ({ id: u.id, name: u.name, phone: u.phone, email: u.email, created_at: now(), requests: s.reqs.filter((r: any) => r.userId === u.id).length, bookings: s.bookings.filter((x: any) => ['confirmed', 'completed'].includes(x.status) && reqOf(s, x.requestId).userId === u.id).length }))); }
  if ((m = /^\/admin\/customers\/(\d+)$/.exec(path)) && method === 'GET') { if ((g = P('crm.view'))) return g; const u = s.users.find((x: any) => x.id === Number(m![1]) && x.role === 'customer'); if (!u) return err(404, 'Customer not found'); const rs = s.reqs.filter((r: any) => r.userId === u.id).slice().reverse();
    return ok({ id: u.id, name: u.name, phone: u.phone, email: u.email, createdAt: now(), requests: rs.map((r: any) => ({ id: r.id, requestNo: r.requestNo, status: r.status, functionType: r.functionType, eventDate: r.eventDate, guestCount: r.guestCount, estimatedTotal: r.estimatedTotal })),
      bookings: s.bookings.filter((x: any) => rs.some((r: any) => r.id === x.requestId)).map((x: any) => ({ id: x.id, booking_no: x.bookingNo, event_date: x.eventDate, slot: x.slot, status: x.status, total: money(verOf(s, x)?.grandTotal) })),
      quotations: s.quotes.filter((x: any) => rs.some((r: any) => r.id === x.requestId)).map((x: any) => ({ id: x.id, quote_no: x.quoteNo, status: x.status, current_version: x.currentVersion, request_no: reqOf(s, x.requestId).requestNo })), notes: s.notes.filter((n: any) => n.userId === u.id).slice().reverse(), feedback: [] }); }
  if ((m = /^\/admin\/customers\/(\d+)\/notes$/.exec(path)) && method === 'POST') { if ((g = P('crm.manage'))) return g; if (!b.note || !b.note.trim()) return bad('note', 'Write a note'); const n = { id: nid(s, 'note'), userId: Number(m[1]), note: b.note.trim(), createdBy: me.id, createdAt: now() }; s.notes.push(n); save(s); return ok(n, 201); }

  // staff
  if (path === '/admin/staff' && method === 'GET') { if ((g = P('staff.manage'))) return g; return ok(s.users.filter((u: any) => u.role !== 'customer').map((u: any) => ({ id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role, active: u.active !== false }))); }
  if (path === '/admin/staff' && method === 'POST') { if ((g = P('staff.manage'))) return g; if (!/^[6-9]\d{9}$/.test(b.phone ?? '')) return bad('phone', 'Enter a valid 10-digit Indian mobile number'); if (!b.name || b.name.trim().length < 2) return bad('name', 'Enter a name'); if (!b.password || b.password.length < 10) return bad('password', 'Use at least 10 characters');
    if (s.users.some((u: any) => u.phone === b.phone)) return err(409, 'This phone number is already registered'); const u = { id: nid(s, 'user') + 1, name: b.name.trim(), phone: b.phone, username: null, email: null, role: b.role, pw: b.password, active: true }; s.users.push(u); save(s); return ok({ id: u.id, name: u.name, phone: u.phone, role: u.role }, 201); }
  if ((m = /^\/admin\/staff\/(\d+)$/.exec(path)) && method === 'PATCH') { if ((g = P('staff.manage'))) return g; const id = Number(m[1]); if (id === me.id) return err(409, 'You cannot change your own role or status'); const u = s.users.find((x: any) => x.id === id && x.role !== 'customer'); if (!u) return err(404, 'Not found'); if (b.role) u.role = b.role; if (b.active !== undefined) u.active = b.active; save(s); return ok({ id: u.id, role: u.role, active: u.active }); }

  // finance
  if ((m = /^\/admin\/bookings\/(\d+)\/ledger$/.exec(path))) { if ((g = P('payments.view'))) return g; const bk = s.bookings.find((x: any) => x.id === Number(m![1])); if (!bk) return err(404, 'Booking not found'); const v = verOf(s, bk), t = money(v?.grandTotal), pd = paid(s, bk.id), ex = s.exps.filter((e: any) => e.bookingId === bk.id);
    return ok({ bookingNo: bk.bookingNo, customerName: reqOf(s, bk.requestId).customerName, grandTotal: t, paid: pd, balance: r2(t - pd), expensesTotal: r2(ex.reduce((a: number, e: any) => a + money(e.amount), 0)), payments: s.pays.filter((p: any) => p.bookingId === bk.id).slice().reverse(), expenses: ex }); }
  if (path === '/admin/payments' && method === 'GET') { if ((g = P('payments.view'))) return g; return ok(s.pays.filter((p: any) => (!q.from || p.paidOn >= q.from) && (!q.to || p.paidOn <= q.to)).slice().reverse().map((p: any) => { const bk = s.bookings.find((x: any) => x.id === p.bookingId); return { id: p.id, receiptNo: p.receiptNo, amount: p.amount, method: p.method, reference: p.reference, paidOn: p.paidOn, status: p.status, bookingId: p.bookingId, bookingNo: bk.bookingNo, customerName: reqOf(s, bk.requestId).customerName }; })); }
  if (path === '/admin/outstanding') { if ((g = P('payments.view'))) return g; return ok(outstanding(s)); }
  if ((m = /^\/admin\/bookings\/(\d+)\/payments$/.exec(path)) && method === 'POST') { if ((g = P('payments.manage'))) return g; const bk = s.bookings.find((x: any) => x.id === Number(m![1])); if (!bk) return err(404, 'Booking not found'); if (bk.status === 'cancelled') return err(409, 'This booking is cancelled');
    const a = Number(b.amount); if (!(a > 0)) return bad('amount', 'Amount must be greater than zero'); if (!['cash', 'upi', 'bank_transfer', 'card', 'cheque', 'other'].includes(b.method)) return bad('method', 'Choose a method'); if (!b.paidOn) return bad('paidOn', 'Date required');
    if (b.paidOn > iso(new Date(Date.now() + 864e5))) return err(422, 'Payment date cannot be in the future'); const t = money(verOf(s, bk)?.grandTotal), bal = r2(t - paid(s, bk.id)); if (a > bal + 0.001) return err(422, `Amount exceeds the balance due (₹${bal})`);
    const p = { id: nid(s, 'pay'), receiptNo: no(s, 'RC'), bookingId: bk.id, amount: S_(a), method: b.method, reference: b.reference ?? null, paidOn: b.paidOn, note: b.note ?? null, status: 'received', voidReason: null, recordedBy: me.id, createdAt: now() }; s.pays.push(p);
    notify(s, reqOf(s, bk.requestId).userId, 'Payment received', `We received ₹${a} for ${bk.bookingNo}. Receipt ${p.receiptNo}.`, bk.requestId); save(s); return ok({ p, balance: r2(bal - a) }, 201); }
  if ((m = /^\/admin\/payments\/(\d+)\/void$/.exec(path)) && method === 'POST') { if ((g = P('payments.manage'))) return g; const p = s.pays.find((x: any) => x.id === Number(m![1]) && x.status === 'received'); if (!p) return err(404, 'Payment not found or already void'); if (!b.reason || b.reason.trim().length < 3) return bad('reason', 'Give a reason'); p.status = 'void'; p.voidReason = b.reason; save(s); return ok(p); }
  if ((m = /^\/admin\/payments\/(\d+)\/receipt$/.exec(path))) { if ((g = P('payments.view'))) return g; const p = s.pays.find((x: any) => x.id === Number(m![1])); return p ? res(200, receiptDoc(s, p), { 'Content-Type': 'text/html' }) : err(404, 'Not found'); }
  if (path === '/admin/expenses' && method === 'GET') { if ((g = P('expenses.manage'))) return g; return ok(s.exps.filter((e: any) => (!q.from || e.spentOn >= q.from) && (!q.to || e.spentOn <= q.to) && (!q.bookingId || e.bookingId === Number(q.bookingId))).slice().reverse()); }
  if (path === '/admin/expenses' && method === 'POST') { if ((g = P('expenses.manage'))) return g; if (!(Number(b.amount) > 0)) return bad('amount', 'Amount must be greater than zero'); if (b.bookingId && !s.bookings.some((x: any) => x.id === b.bookingId)) return err(422, 'Booking not found');
    const e = { id: nid(s, 'exp'), bookingId: b.bookingId ?? null, category: b.category, amount: S_(Number(b.amount)), spentOn: b.spentOn, vendor: b.vendor ?? null, note: b.note ?? null, paymentMethod: b.paymentMethod ?? null, receiptUrl: b.receiptUrl ?? null, recordedBy: me.id, createdAt: now() }; s.exps.push(e); save(s); return ok(e, 201); }
  if ((m = /^\/admin\/expenses\/(\d+)$/.exec(path))) { if ((g = P('expenses.manage'))) return g; const e = s.exps.find((x: any) => x.id === Number(m![1])); if (!e) return err(404, 'Not found');
    if (method === 'DELETE') { s.exps = s.exps.filter((x: any) => x !== e); save(s); return ok({ ok: true }); } if (b.amount !== undefined) b.amount = S_(Number(b.amount)); Object.assign(e, b); save(s); return ok(e); }

  // event workspace
  if ((m = /^\/admin\/bookings\/(\d+)\/workspace$/.exec(path))) { if ((g = P('workspace.view'))) return g; const bk = s.bookings.find((x: any) => x.id === Number(m![1])); if (!bk) return err(404, 'Booking not found'); const r = reqOf(s, bk.requestId);
    return ok({ booking: { ...bk, workspaceNotes: s.wsNotes[bk.id] ?? null }, event: { customerName: r.customerName, customerPhone: r.customerPhone, functionType: r.functionType, guests: r.guestCount, venueName: r.venueName, venueAddress: r.venueAddress, eventTime: r.eventTime, foodPref: r.foodPref },
      menu: s.items.filter((i: any) => i.requestId === r.id).map((i: any) => ({ name_ta: i.nameTa, quantity: i.quantity, food_type: i.foodType })), tasks: s.tasks.filter((t: any) => t.bookingId === bk.id).map((t: any) => ({ id: t.id, booking_id: t.bookingId, title: t.title, status: t.status, due_date: t.dueDate, notes: t.notes, assignee_name: s.users.find((u: any) => u.id === t.assignedTo)?.name ?? null })).sort((a: any, c: any) => Number(a.status === 'done') - Number(c.status === 'done') || a.id - c.id) }); }
  if ((m = /^\/admin\/bookings\/(\d+)\/workspace-notes$/.exec(path)) && method === 'PUT') { if ((g = P('workspace.manage'))) return g; s.wsNotes[Number(m[1])] = b.notes; save(s); return ok({ ok: true }); }
  if ((m = /^\/admin\/bookings\/(\d+)\/tasks$/.exec(path)) && method === 'POST') { if ((g = P('workspace.manage'))) return g; const bk = s.bookings.find((x: any) => x.id === Number(m![1])); if (!bk) return err(404, 'Booking not found'); if (!b.title || b.title.trim().length < 2) return bad('title', 'Enter a task');
    if (b.assignedTo) { const u = s.users.find((x: any) => x.id === b.assignedTo); if (!u || u.role === 'customer') return err(422, 'Assignee must be a staff member'); } const t = { id: nid(s, 'task'), bookingId: bk.id, title: b.title.trim(), assignedTo: b.assignedTo ?? null, status: 'todo', dueDate: b.dueDate ?? null, notes: null }; s.tasks.push(t); if (t.assignedTo) notify(s, t.assignedTo, 'New task assigned', t.title); save(s); return ok(t, 201); }
  if ((m = /^\/admin\/tasks\/(\d+)$/.exec(path))) { const t = s.tasks.find((x: any) => x.id === Number(m![1])); if (!t) return err(404, 'Not found');
    if (method === 'DELETE') { if ((g = P('workspace.manage'))) return g; s.tasks = s.tasks.filter((x: any) => x !== t); save(s); return ok({ ok: true }); }
    const mine = t.assignedTo === me.id; if (!can(me, 'workspace.manage') && !(mine && Object.keys(b).every((k) => k === 'status'))) return NA(); Object.assign(t, b); save(s); return ok(t); }
  if (path === '/admin/my-tasks') { if ((g = P('workspace.view'))) return g; return ok(s.tasks.filter((t: any) => t.assignedTo === me.id && t.status !== 'done').map((t: any) => { const bk = s.bookings.find((x: any) => x.id === t.bookingId); return { id: t.id, title: t.title, status: t.status, due_date: t.dueDate, booking_no: bk.bookingNo, event_date: bk.eventDate }; })); }

  // reports
  if ((m = /^\/admin\/reports\/(\w+)$/.exec(path))) { if ((g = P('reports.view'))) return g; const y = new Date().getFullYear(); const from = q.from ?? `${y}-01-01`, to = q.to ?? `${y}-12-31`; const rep: any = report(s, m[1], from, to); if (!rep) return err(404, 'Unknown report');
    const cols = rep.columns.map((c: any) => Array.isArray(c) ? ({ key: c[0], label: c[1], money: !!c[2] }) : c); const fmt = q.format ?? 'json';
    if (fmt === 'json') return ok({ ...rep, columns: cols, from, to });
    if (fmt === 'csv') { const cell = (v: any) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }; return res(200, '﻿' + [cols.map((c: any) => cell(c.label)).join(','), ...rep.rows.map((r: any) => cols.map((c: any) => cell(r[c.key])).join(','))].join('\r\n'), { 'Content-Type': 'text/csv; charset=utf-8' }); }
    return err(400, 'Excel and PDF export run on the live server. CSV export works in this preview.'); }

  // menu management
  if (path.startsWith('/admin/menu/')) { if ((g = P('menu.manage'))) return g; const sub = path.slice('/admin/menu'.length);
    if (sub === '/upload') { const f: any = init.body instanceof FormData ? init.body.get('file') : null; if (!f) return err(400, 'No file received'); if (f.size > 3 * 1024 * 1024) return err(400, 'Image must be 3 MB or smaller'); if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return err(415, 'Only JPEG, PNG or WebP images are allowed');
      const url: string = await new Promise((ok2) => { const fr = new FileReader(); fr.onload = () => ok2(String(fr.result)); fr.readAsDataURL(f); }); return ok({ url }, 201); }
    if (sub === '/categories') return method === 'GET' ? ok(s.cats) : err(405, 'Not available in the preview');
    if (sub === '/dishes' && method === 'GET') return ok(s.dishes);
    if (sub === '/dishes' && method === 'POST') { if (!b.nameTa || !b.nameTa.trim()) return bad('nameTa', 'Enter the dish name'); if (s.dishes.some((d: any) => d.nameTa === b.nameTa.trim())) return err(409, 'A dish with this name already exists'); const d = { id: Math.max(0, ...s.dishes.map((x: any) => x.id)) + 1, nameTa: b.nameTa.trim(), categoryId: b.categoryId ?? null, foodType: b.foodType, price: b.price ?? null, imageUrl: b.imageUrl ?? null, featured: !!b.featured, popular: !!b.popular, active: b.active !== false, packageCount: 0, createdAt: now() }; s.dishes.push(d); save(s); return ok(d, 201); }
    if ((m = /^\/dishes\/(\d+)$/.exec(sub))) { const d = s.dishes.find((x: any) => x.id === Number(m![1])); if (!d) return err(404, 'Not found');
      if (method === 'PATCH') { if (b.nameTa && s.dishes.some((x: any) => x.nameTa === b.nameTa && x.id !== d.id)) return err(409, 'A dish with this name already exists'); Object.assign(d, b); save(s); return ok(d); }
      if (method === 'DELETE') { const used = Object.values(s.det).some((p: any) => p.sections.some((x: any) => x.items.some((i: any) => i.dishId === d.id))) || s.items.some((i: any) => i.dishId === d.id); if (used) { d.active = false; save(s); return ok({ ok: true, disabled: true, message: 'Dish is used in menus or requests, so it was disabled instead of deleted.' }); } s.dishes = s.dishes.filter((x: any) => x !== d); save(s); return ok({ ok: true }); } }
    if (sub === '/packages' && method === 'GET') return ok(s.pkgs);
    if (sub === '/packages' && method === 'POST') { if (!b.code || !b.nameTa) return bad('code', 'Code and name are required'); if (s.pkgs.some((p: any) => p.code === b.code)) return err(409, 'A package with this code already exists'); const p = { id: Math.max(0, ...s.pkgs.map((x: any) => x.id)) + 1, code: b.code, nameTa: b.nameTa, categoryId: b.categoryId ?? null, foodType: b.foodType, packageType: b.packageType ?? 'fixed', priceBasis: b.priceBasis ?? 'per_plate', price: b.price ?? null, imageUrl: b.imageUrl ?? null, featured: !!b.featured, popular: !!b.popular, active: b.active !== false, sortOrder: b.sortOrder ?? 99 }; s.pkgs.push(p); s.det[p.id] = { ...p, sections: [] }; save(s); return ok(p, 201); }
    if ((m = /^\/packages\/(\d+)$/.exec(sub))) { const id = Number(m[1]); const p = s.pkgs.find((x: any) => x.id === id); if (!p) return err(404, 'Not found');
      if (method === 'GET') return ok({ ...p, sections: s.det[id].sections }); if (method === 'PATCH') { if (b.code && s.pkgs.some((x: any) => x.code === b.code && x.id !== id)) return err(409, 'A package with this code already exists'); Object.assign(p, b); Object.assign(s.det[id], b); save(s); return ok(p); }
      if (method === 'DELETE') { if (s.reqs.some((r: any) => r.packageId === id)) { p.active = false; save(s); return ok({ ok: true, disabled: true, message: 'Package is used by requests, so it was disabled instead of deleted.' }); } s.pkgs = s.pkgs.filter((x: any) => x !== p); delete s.det[id]; save(s); return ok({ ok: true }); } }
    if ((m = /^\/packages\/(\d+)\/sections$/.exec(sub)) && method === 'PUT') { const id = Number(m[1]); if (!s.det[id]) return err(404, 'Not found'); const secs: any[] = [];
      for (const [si, sec] of (b.sections ?? []).entries()) { const sid = nid(s, 'sec') + 1000; const items: any[] = []; for (const dishId of sec.dishIds) { const d = s.dishes.find((x: any) => x.id === dishId); if (!d) return err(422, 'Invalid dish in package'); items.push({ sectionId: sid, dishId, nameTa: d.nameTa, foodType: d.foodType }); } secs.push({ id: sid, packageId: id, labelTa: sec.labelTa ?? null, headcount: sec.headcount ?? null, sortOrder: si, items }); }
      s.det[id].sections = secs; save(s); return ok({ ...s.pkgs.find((x: any) => x.id === id), sections: secs }); }
  }
  return err(404, 'Not found');
}

function verFields(q: any) { const c = calcQuote(q); return { pricingMode: q.pricingMode, rate: S_(q.rate), guests: q.guests, additionalCharges: q.additionalCharges, menuAmount: S_(c.menuAmount), additionalTotal: S_(c.additionalTotal), subtotal: S_(c.subtotal), serviceType: q.serviceType, serviceValue: S_(q.serviceValue), serviceAmount: S_(c.serviceAmount), discountType: q.discountType, discountValue: S_(q.discountValue), discountAmount: S_(c.discountAmount), grandTotal: S_(c.grandTotal), advanceType: q.advanceType, advanceValue: S_(q.advanceValue), advanceAmount: S_(c.advanceAmount), balanceAmount: S_(c.balanceAmount), notes: q.notes ?? null, terms: q.terms ?? null, validUntil: q.validUntil ?? null }; }
function mkVer(s: St, qt: any, version: number, q: any, menuSnapshot: any, packageLabel: string | null) { return { id: nid(s, 'ver'), quotationId: qt.id, version, status: 'draft', ...verFields(q), menuSnapshot, packageLabel, sentAt: null, respondedAt: null, customerNote: null, createdAt: now() }; }

window.fetch = function (url: any, init: RequestInit = {}) {
  if (typeof url !== 'string' || url.indexOf(API) !== 0) return realFetch(url, init);
  let path = url.slice(API.length); const q: Record<string, string> = {}; const qi = path.indexOf('?');
  if (qi >= 0) { path.slice(qi + 1).split('&').forEach((p) => { const kv = p.split('='); q[kv[0]] = decodeURIComponent(kv[1] ?? ''); }); path = path.slice(0, qi); }
  const method = (init.method ?? 'GET').toUpperCase(); let body: any = {}; try { body = typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch { /* ignore */ }
  const h: any = init.headers; const auth = (h && typeof h.get === 'function' ? h.get('Authorization') : h && (h.Authorization ?? h.authorization)) ?? '';
  return route(method, path, q, body, auth, init).catch((e) => err(500, 'Preview error: ' + (e?.message ?? e)));
} as any;

// Staff are sent to the admin portal, customers stay in the app (the live site does this with /admin/).
(window as any).__previewUser = () => { try { const t = JSON.parse(localStorage.getItem('kannan.tokens') ?? 'null'); const id = Number(/demo-(\d+)/.exec(t?.access ?? '')?.[1]); return load().users.find((u: any) => u.id === id) ?? null; } catch { return null; } };
