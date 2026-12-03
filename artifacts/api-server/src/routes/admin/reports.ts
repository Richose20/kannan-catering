import { Router } from 'express';
import { z } from 'zod';
import ExcelJS from 'exceljs';
import { pool } from '../../db/client.js';
import { requireAuth } from '../../lib/auth.js';
import { requirePerm } from '../../lib/rbac.js';
import { requireStaff } from '../../lib/staffGuard.js';
import { renderPdf } from '../../lib/quotePdf.js';
import { logAct } from '../../lib/notify.js';
import { db } from '../../db/client.js';

export const adminReports = Router();
adminReports.use('/reports', requireAuth, requireStaff, requirePerm('reports.view'));

type Col = { key: string; label: string; money?: boolean };
type Rep = { title: string; columns: Col[]; rows: Record<string, any>[]; totals?: Record<string, number> };
const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
const sum = (rows: any[], k: string) => Math.round(rows.reduce((a, r) => a + Number(r[k] ?? 0), 0) * 100) / 100;

const BUILDERS: Record<string, (f: string, t: string) => Promise<Rep>> = {
  bookings: async (f, t) => { const rows = await q(`select b.booking_no, b.event_date::text as event_date, b.slot, r.customer_name, r.customer_phone, r.function_type, r.guest_count, b.status, coalesce(v.grand_total,0)::float as total
      from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id where b.event_date between $1 and $2 order by b.event_date, b.slot`, [f, t]);
    return { title: 'Bookings', rows, totals: { total: sum(rows.filter((r) => r.status !== 'cancelled'), 'total') }, columns: [{ key: 'booking_no', label: 'Booking' }, { key: 'event_date', label: 'Event date' }, { key: 'slot', label: 'Slot' }, { key: 'customer_name', label: 'Customer' }, { key: 'customer_phone', label: 'Mobile' }, { key: 'function_type', label: 'Function' }, { key: 'guest_count', label: 'Guests' }, { key: 'status', label: 'Status' }, { key: 'total', label: 'Quotation total (₹)', money: true }] }; },
  payments: async (f, t) => { const rows = await q(`select p.receipt_no, p.paid_on::text as paid_on, r.customer_name, b.booking_no, p.method, coalesce(p.reference,'') as reference, p.amount::float as amount, p.status
      from payments p join bookings b on b.id=p.booking_id join catering_requests r on r.id=b.request_id where p.paid_on between $1 and $2 order by p.paid_on, p.id`, [f, t]);
    return { title: 'Payments received', rows, totals: { amount: sum(rows.filter((r) => r.status === 'received'), 'amount') }, columns: [{ key: 'receipt_no', label: 'Receipt' }, { key: 'paid_on', label: 'Date' }, { key: 'customer_name', label: 'Customer' }, { key: 'booking_no', label: 'Booking' }, { key: 'method', label: 'Method' }, { key: 'reference', label: 'Reference' }, { key: 'amount', label: 'Amount (₹)', money: true }, { key: 'status', label: 'Status' }] }; },
  outstanding: async () => { const rows = await q(`select b.booking_no, b.event_date::text as event_date, r.customer_name, r.customer_phone, v.grand_total::float as total,
      coalesce((select sum(p.amount) from payments p where p.booking_id=b.id and p.status='received'),0)::float as paid
      from bookings b join catering_requests r on r.id=b.request_id join quotation_versions v on v.id=b.quotation_version_id where b.status='confirmed' order by b.event_date`);
    const out = rows.map((r) => ({ ...r, balance: Math.round((r.total - r.paid) * 100) / 100 })).filter((r) => r.balance > 0);
    return { title: 'Outstanding balances', rows: out, totals: { total: sum(out, 'total'), paid: sum(out, 'paid'), balance: sum(out, 'balance') }, columns: [{ key: 'booking_no', label: 'Booking' }, { key: 'event_date', label: 'Event date' }, { key: 'customer_name', label: 'Customer' }, { key: 'customer_phone', label: 'Mobile' }, { key: 'total', label: 'Total (₹)', money: true }, { key: 'paid', label: 'Paid (₹)', money: true }, { key: 'balance', label: 'Balance (₹)', money: true }] }; },
  expenses: async (f, t) => { const rows = await q(`select e.spent_on::text as spent_on, e.category, coalesce(e.vendor,'') as vendor, coalesce(b.booking_no,'General') as booking_no, coalesce(e.note,'') as note, e.amount::float as amount from expenses e left join bookings b on b.id=e.booking_id where e.spent_on between $1 and $2 order by e.spent_on, e.id`, [f, t]);
    return { title: 'Expenses', rows, totals: { amount: sum(rows, 'amount') }, columns: [{ key: 'spent_on', label: 'Date' }, { key: 'category', label: 'Category' }, { key: 'vendor', label: 'Vendor' }, { key: 'booking_no', label: 'Booking' }, { key: 'note', label: 'Note' }, { key: 'amount', label: 'Amount (₹)', money: true }] }; },
  profit: async (f, t) => { const rows = await q(`select b.booking_no, b.event_date::text as event_date, r.customer_name, v.grand_total::float as total,
      coalesce((select sum(p.amount) from payments p where p.booking_id=b.id and p.status='received'),0)::float as received,
      coalesce((select sum(e.amount) from expenses e where e.booking_id=b.id),0)::float as expenses
      from bookings b join catering_requests r on r.id=b.request_id join quotation_versions v on v.id=b.quotation_version_id where b.status in ('confirmed','completed') and b.event_date between $1 and $2 order by b.event_date`, [f, t]);
    const out = rows.map((r) => ({ ...r, margin: Math.round((r.total - r.expenses) * 100) / 100 }));
    return { title: 'Event profitability (quotation total − event expenses)', rows: out, totals: { total: sum(out, 'total'), received: sum(out, 'received'), expenses: sum(out, 'expenses'), margin: sum(out, 'margin') }, columns: [{ key: 'booking_no', label: 'Booking' }, { key: 'event_date', label: 'Event date' }, { key: 'customer_name', label: 'Customer' }, { key: 'total', label: 'Total (₹)', money: true }, { key: 'received', label: 'Received (₹)', money: true }, { key: 'expenses', label: 'Expenses (₹)', money: true }, { key: 'margin', label: 'Margin (₹)', money: true }] }; },
  monthly: async (f, t) => { const rows = await q(`select to_char(m,'YYYY-MM') as month,
      (select count(*)::int from bookings b where b.status in ('confirmed','completed') and date_trunc('month', b.event_date)=m) as bookings,
      (select coalesce(sum(v.grand_total),0)::float from bookings b join quotation_versions v on v.id=b.quotation_version_id where b.status in ('confirmed','completed') and date_trunc('month', b.event_date)=m) as booked_value,
      (select coalesce(sum(p.amount),0)::float from payments p where p.status='received' and date_trunc('month', p.paid_on)=m) as received,
      (select coalesce(sum(e.amount),0)::float from expenses e where date_trunc('month', e.spent_on)=m) as expenses
      from generate_series(date_trunc('month',$1::date), date_trunc('month',$2::date), interval '1 month') m order by 1`, [f, t]);
    return { title: 'Monthly summary', rows, totals: { bookings: sum(rows, 'bookings'), booked_value: sum(rows, 'booked_value'), received: sum(rows, 'received'), expenses: sum(rows, 'expenses') }, columns: [{ key: 'month', label: 'Month' }, { key: 'bookings', label: 'Bookings' }, { key: 'booked_value', label: 'Booked value (₹)', money: true }, { key: 'received', label: 'Received (₹)', money: true }, { key: 'expenses', label: 'Expenses (₹)', money: true }] }; },
  revenue: async (f, t) => { const rows = await q(`select b.booking_no, b.event_date::text as event_date, r.customer_name, r.function_type, coalesce(v.grand_total,0)::float as total,
      coalesce((select sum(p.amount) from payments p where p.booking_id=b.id and p.status='received'),0)::float as collected from bookings b join catering_requests r on r.id=b.request_id left join quotation_versions v on v.id=b.quotation_version_id
      where b.status in ('confirmed','completed') and b.event_date between $1 and $2 order by b.event_date`, [f, t]);
    const out = rows.map((r) => ({ ...r, balance: Math.round((r.total - r.collected) * 100) / 100 }));
    return { title: 'Revenue (confirmed & completed bookings)', rows: out, totals: { total: sum(out, 'total'), collected: sum(out, 'collected'), balance: sum(out, 'balance') }, columns: [{ key: 'booking_no', label: 'Booking' }, { key: 'event_date', label: 'Event date' }, { key: 'customer_name', label: 'Customer' }, { key: 'function_type', label: 'Function' }, { key: 'total', label: 'Booking value', money: true }, { key: 'collected', label: 'Collected', money: true }, { key: 'balance', label: 'Balance', money: true }] }; },
  pnl: async (f, t) => { const ev = await q(`select b.id, coalesce(v.grand_total,0)::float as revenue, b.event_date from bookings b left join quotation_versions v on v.id=b.quotation_version_id where b.status in ('confirmed','completed') and (b.status='completed' or b.event_date<=current_date) and b.event_date between $1 and $2`, [f, t]);
    const rev = sum(ev, 'revenue'); const [d] = await q(`select coalesce(sum(amount),0)::float as v from expenses where booking_id = any($3::int[]) and spent_on between $1 and $2`, [f, t, ev.map((e) => e.id)]);
    const [o] = await q(`select coalesce(sum(amount),0)::float as v from expenses where booking_id is null and spent_on between $1 and $2`, [f, t]);
    const gross = Math.round((rev - d.v) * 100) / 100, net = Math.round((gross - o.v) * 100) / 100;
    const rows = [{ line: 'Total revenue (recognised)', amount: rev }, { line: 'Direct event costs', amount: d.v }, { line: 'Gross profit', amount: gross }, { line: 'Operating expenses (general)', amount: o.v }, { line: 'Net profit', amount: net }, { line: 'Profit margin %', amount: rev > 0 ? Math.round((net / rev) * 10000) / 100 : 0 }];
    return { title: 'Profit & Loss', rows, columns: [{ key: 'line', label: 'Line' }, { key: 'amount', label: 'Amount', money: true }] }; },
  customers: async () => { const rows = await q(`select u.name, u.phone, coalesce(u.email,'') as email, count(r.id)::int as requests, count(b.id) filter (where b.status in ('confirmed','completed'))::int as bookings,
      coalesce(sum(v.grand_total) filter (where b.status in ('confirmed','completed')),0)::float as value from users u left join catering_requests r on r.user_id=u.id left join bookings b on b.request_id=r.id left join quotation_versions v on v.id=b.quotation_version_id where u.role='customer' group by u.id order by value desc, u.name`);
    return { title: 'Customers', rows, totals: { value: sum(rows, 'value') }, columns: [{ key: 'name', label: 'Customer' }, { key: 'phone', label: 'Mobile' }, { key: 'email', label: 'E-mail' }, { key: 'requests', label: 'Requests' }, { key: 'bookings', label: 'Bookings' }, { key: 'value', label: 'Booked value', money: true }] }; },
  menus: async (f, t) => { const rows = await q(`select i.name_ta as dish, i.food_type as type, count(distinct r.id)::int as requests, coalesce(sum(i.quantity),0)::int as quantity from request_items i join catering_requests r on r.id=i.request_id
      where r.event_date between $1 and $2 and r.status<>'cancelled' group by 1,2 order by 3 desc, 1`, [f, t]);
    return { title: 'Menu popularity', rows, columns: [{ key: 'dish', label: 'Dish' }, { key: 'type', label: 'Veg / Non-Veg' }, { key: 'requests', label: 'Requests' }, { key: 'quantity', label: 'Quantity' }] }; },
  foodpref: async (f, t) => { const rows = await q(`select food_pref as preference, count(*)::int as requests, coalesce(sum(guest_count),0)::int as guests from catering_requests where event_date between $1 and $2 and status<>'cancelled' group by 1 order by 2 desc`, [f, t]);
    return { title: 'Veg / Non-Veg demand', rows, totals: { requests: sum(rows, 'requests'), guests: sum(rows, 'guests') }, columns: [{ key: 'preference', label: 'Preference' }, { key: 'requests', label: 'Requests' }, { key: 'guests', label: 'Guests' }] }; },
};

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
// Neutralise spreadsheet formula injection from user-entered text.
const safe = (v: any) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v);
const csvCell = (v: any) => { const s = String(safe(v) ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

adminReports.get('/reports/:type', async (req, res) => {
  const type = String(req.params.type); const b = BUILDERS[type]; if (!b) return res.status(404).json({ error: 'Unknown report' });
  const p = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(new Date().getFullYear() + '-01-01'), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(new Date().getFullYear() + '-12-31'), format: z.enum(['json', 'csv', 'xlsx', 'pdf']).default('json') }).safeParse(req.query);
  if (!p.success) return res.status(400).json({ error: 'Invalid dates or format' });
  const { from, to, format } = p.data; const rep = await b(from, to); const name = `kannan-${type}-${from}_${to}`;
  if (format === 'json') return res.json({ ...rep, from, to });
  await logAct(db, req.user!.id, 'report.export', 'report', type, { format, from, to });
  if (format === 'csv') {
    const lines = [rep.columns.map((c) => csvCell(c.label)).join(','), ...rep.rows.map((r) => rep.columns.map((c) => csvCell(r[c.key])).join(','))];
    return res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"` }).send('﻿' + lines.join('\r\n'));
  }
  if (format === 'xlsx') {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(rep.title.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '));
    ws.columns = rep.columns.map((c) => ({ header: c.label, key: c.key, width: Math.max(14, c.label.length + 4), style: c.money ? { numFmt: '#,##0.00' } : {} }));
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }; ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7A1F1F' } };
    rep.rows.forEach((r) => ws.addRow(Object.fromEntries(rep.columns.map((c) => [c.key, safe(r[c.key])]))));
    if (rep.totals) { const tr = ws.addRow(Object.fromEntries(rep.columns.map((c, i) => [c.key, i === 0 ? 'Total' : rep.totals![c.key] ?? '']))); tr.font = { bold: true }; }
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    return res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}.xlsx"` }).send(buf);
  }
  const fmt = (c: Col, v: any) => c.money ? Number(v ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : esc(v);
  const html = `<!doctype html><meta charset="utf-8"><style>body{font-family:sans-serif;font-size:10px;color:#2b2420}h1{color:#7a1f1f;font-size:18px;margin:0}table{width:100%;border-collapse:collapse;margin-top:10px}th{background:#7a1f1f;color:#fff;text-align:left;padding:5px}td{padding:4px 5px;border-bottom:1px solid #eee}.r{text-align:right}tfoot td{font-weight:bold;border-top:2px solid #b8860b}</style>
<h1>Kannan A to Z Catering — ${esc(rep.title)}</h1><div>${esc(from)} to ${esc(to)} • Generated ${new Date().toLocaleDateString('en-IN')}</div>
<table><thead><tr>${rep.columns.map((c) => `<th class="${c.money ? 'r' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rep.rows.map((r) => `<tr>${rep.columns.map((c) => `<td class="${c.money ? 'r' : ''}">${fmt(c, r[c.key])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${rep.columns.length}">No records in this period</td></tr>`}</tbody>
${rep.totals ? `<tfoot><tr>${rep.columns.map((c, i) => `<td class="${c.money ? 'r' : ''}">${i === 0 ? 'Total' : rep.totals![c.key] !== undefined ? fmt(c, rep.totals![c.key]) : ''}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
  const pdf = await renderPdf(html);
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${name}.pdf"` }).send(pdf);
});
