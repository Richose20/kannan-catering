import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { get, download, inr, label, fmtDate } from '../api';
import { Card, Empty, Err, Field, Loading, useAct } from '../ui';
import { GroupBars, Donut, C, compact } from '../charts';

/** [id, title, backend builder, uses the financial-year dates] */
const TYPES: [string, string, string, boolean?][] = [['booking', 'Booking report', 'bookings'], ['revenue', 'Revenue report', 'revenue'], ['collection', 'Collection report', 'payments'], ['pending', 'Pending payments', 'outstanding'], ['expense', 'Expense report', 'expenses'], ['pnl', 'Profit & Loss', 'pnl'],
  ['eventprofit', 'Event-wise profit', 'profit'], ['customer', 'Customer report', 'customers'], ['menu', 'Menu popularity', 'menus'], ['foodpref', 'Veg / Non-Veg', 'foodpref'], ['monthly', 'Monthly business', 'monthly'], ['fy', 'Financial year', 'monthly', true]];
const fyDates = (start: number) => ({ from: `${start}-04-01`, to: `${start + 1}-03-31` });
const curFY = () => { const n = new Date(); return n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1; };
const CAT_COL = [C.green, C.gold, C.blue, C.rose, C.purple, C.amber, '#4C9F8F', '#9A6B3F', C.grey];

export default function Reports() {
  const fy0 = curFY(); const [fy, setFy] = useState(fy0); const [from, setFrom] = useState(fyDates(fy0).from); const [to, setTo] = useState(fyDates(fy0).to);
  const [type, setType] = useState('pnl'); const { err, run } = useAct();
  const pickFY = (y: number) => { setFy(y); const d = fyDates(y); setFrom(d.from); setTo(d.to); };
  const t = TYPES.find((x) => x[0] === type)!; const builder = t[2];
  const pnl = useQuery({ queryKey: ['pnl', from, to], queryFn: () => get<any>(`/admin/bi/pnl?from=${from}&to=${to}`) });
  const q = useQuery({ queryKey: ['rep', builder, from, to], queryFn: () => get<any>(`/admin/reports/${builder}?from=${from}&to=${to}`) });
  const cell = (c: any, v: any) => c.money ? inr(v) : typeof v === 'string' && /^[a-z_]+$/.test(v) && ['status', 'slot', 'method', 'category', 'function_type', 'type', 'preference'].includes(c.key) ? (v === 'upi' ? 'UPI' : label(v)) : String(v ?? '');
  const p = pnl.data, s = p?.summary;
  return <div className="stack"><h1>Reports</h1><Err e={err} />
    <div className="filters f4"><Field l="Financial year (Apr–Mar)"><select value={[fy0, fy0 - 1, fy0 - 2].includes(fy) && from === fyDates(fy).from && to === fyDates(fy).to ? fy : ''} onChange={(e) => e.target.value && pickFY(Number(e.target.value))}>
      <option value="">Custom range</option>{[fy0, fy0 - 1, fy0 - 2].map((y) => <option key={y} value={y}>FY {y}-{String(y + 1).slice(2)}</option>)}</select></Field>
      <Field l="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field><Field l="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field></div>

    <section className="panel pnl">
      <header><h3>Profit &amp; Loss · {p?.label ?? '…'}</h3></header>
      {pnl.isLoading ? <Loading /> : pnl.error ? <Err e={pnl.error} /> : <>
        <div className="kpis4 pl6">
          <div><span>Total revenue</span><b>{inr(s.revenue)}</b></div><div><span>Direct event costs</span><b>{inr(s.directCosts)}</b></div><div><span>Gross profit</span><b className={s.grossProfit < 0 ? 'dn' : 'up'}>{inr(s.grossProfit)}</b></div>
          <div><span>Operating expenses</span><b>{inr(s.operatingExpenses)}</b></div><div><span>Net profit</span><b className={s.netProfit < 0 ? 'dn' : 'up'}>{inr(s.netProfit)}</b></div><div><span>Profit margin</span><b>{s.margin}%</b></div></div>
        <div className="kpis4"><div><span>Total bookings</span><b>{p.yearView.totalBookings}</b></div><div><span>Confirmed revenue</span><b>{inr(p.yearView.confirmedRevenue)}</b></div><div><span>Collected</span><b>{inr(p.yearView.collected)}</b></div><div><span>Outstanding balance</span><b>{inr(p.yearView.outstanding)}</b></div><div><span>Expenses</span><b>{inr(p.yearView.expenses)}</b></div></div>
        <div className="two">
          <div><h4 className="sub">Monthly performance</h4><GroupBars labels={p.monthly.map((m: any) => new Date(m.month + '-01T00:00').toLocaleDateString('en-IN', { month: 'short' }))} series={[{ name: 'Revenue', color: C.green, data: p.monthly.map((m: any) => m.revenue) }, { name: 'Expenses', color: C.rose, data: p.monthly.map((m: any) => m.expenses) }]} /></div>
          <div><h4 className="sub">Expenses by category</h4>{p.byCategory.length ? <div className="donut-row"><Donut center={'₹' + compact(p.byCategory.reduce((a: number, c: any) => a + c.amount, 0))} size={120} parts={p.byCategory.map((c: any, i: number) => ({ name: label(c.category), value: c.amount, color: CAT_COL[i % CAT_COL.length] }))} />
            <ul className="lg">{p.byCategory.slice(0, 7).map((c: any, i: number) => <li key={c.category}><b style={{ background: CAT_COL[i % CAT_COL.length] }} />{c.category === 'staff_wages' ? 'Staff wages' : label(c.category)} <em>{inr(c.amount)}</em></li>)}</ul></div> : <Empty>No expenses recorded.</Empty>}</div></div>
        <h4 className="sub">Event-wise profitability <span className="muted small">(actual recorded expenses)</span></h4>
        {p.events.length ? <div className="tablewrap"><table><thead><tr><th>Booking</th><th>Date</th><th>Customer</th><th>Function</th><th className="r">Revenue</th><th className="r">Estimated cost</th><th className="r">Actual expenses</th><th className="r">Profit</th><th className="r">Margin</th></tr></thead><tbody>
          {p.events.map((e: any) => <tr key={e.id}><td>{e.booking_no}</td><td>{fmtDate(e.event_date)}</td><td>{e.customer_name}</td><td>{label(e.function_type)}</td><td className="r">{inr(e.revenue)}</td><td className="r">{e.estimated_cost != null ? inr(e.estimated_cost) : '—'}</td><td className="r">{e.costKnown ? inr(e.actual_cost) : <span className="muted">none yet</span>}</td>
            <td className="r">{e.costKnown ? <b className={e.profit < 0 ? 'dn' : 'up'}>{inr(e.profit)}</b> : '—'}</td><td className="r">{e.costKnown ? `${e.margin}%` : '—'}</td></tr>)}</tbody></table></div> : <Empty>No completed events in this period.</Empty>}
        <ul className="notes">{p.notes.map((n: string) => <li key={n}>{n}</li>)}</ul></>}
    </section>

    <h2 className="sec">All reports</h2>
    <div className="chipbar" role="tablist" aria-label="Report type">{TYPES.map(([k, l, , isFy]) => <button key={k} role="tab" aria-selected={type === k} className={type === k ? 'on' : ''} onClick={() => { setType(k); if (isFy) pickFY(fy0); }}>{l}</button>)}</div>
    <div className="row wrap">{(['pdf', 'xlsx', 'csv'] as const).map((f) => <button key={f} className="btn" onClick={() => run(() => download(`/admin/reports/${builder}?from=${from}&to=${to}&format=${f}`, `kannan-${type}-${from}_${to}.${f}`))}>Export {f === 'xlsx' ? 'Excel' : f.toUpperCase()}</button>)}</div>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : <Card title={t[1] + (t[3] ? ` · FY ${fy}-${String(fy + 1).slice(2)}` : '')}>{!q.data.rows.length ? <Empty>No records in this period.</Empty> : <div className="tablewrap"><table><thead><tr>{q.data.columns.map((c: any) => <th key={c.key} className={c.money ? 'r' : ''}>{c.label}</th>)}</tr></thead>
      <tbody>{q.data.rows.map((r: any, i: number) => <tr key={i}>{q.data.columns.map((c: any) => <td key={c.key} className={c.money ? 'r' : ''}>{cell(c, r[c.key])}</td>)}</tr>)}</tbody>
      {q.data.totals && <tfoot><tr>{q.data.columns.map((c: any, i: number) => <td key={c.key} className={c.money ? 'r' : ''}><b>{i === 0 ? 'Total' : q.data.totals[c.key] !== undefined ? cell(c, q.data.totals[c.key]) : ''}</b></td>)}</tr></tfoot>}</table></div>}</Card>}
  </div>;
}
