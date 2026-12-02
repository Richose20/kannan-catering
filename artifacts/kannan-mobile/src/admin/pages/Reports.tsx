import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { CH, T, download, fmtDate, get, inr, label, useAct } from '../kit';
import { GroupBars, Donut, compact } from '../charts';
import { B, Between, Btn, Card, Chips, DateInput, Empty, Err, Field, H1, H4, Kpis, Loading, Muted, Panel, Rec, Row, Select, Tx } from '../ui';
import { AdminPage } from '../Shell';

const TYPES: [string, string, string, boolean?][] = [['booking', 'Booking report', 'bookings'], ['revenue', 'Revenue report', 'revenue'], ['collection', 'Collection report', 'payments'], ['pending', 'Pending payments', 'outstanding'], ['expense', 'Expense report', 'expenses'], ['pnl', 'Profit & Loss', 'pnl'],
  ['eventprofit', 'Event-wise profit', 'profit'], ['customer', 'Customer report', 'customers'], ['menu', 'Menu popularity', 'menus'], ['foodpref', 'Veg / Non-Veg', 'foodpref'], ['monthly', 'Monthly business', 'monthly'], ['fy', 'Financial year', 'monthly', true]];
const fyDates = (s: number) => ({ from: `${s}-04-01`, to: `${s + 1}-03-31` });
const curFY = () => { const n = new Date(); return n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1; };
const CAT_COL = [CH.green, CH.gold, CH.blue, CH.rose, CH.purple, CH.amber, '#4C9F8F', '#9A6B3F', CH.grey];

export default function Reports() {
  const fy0 = curFY(); const [fy, setFy] = useState(fy0); const [from, setFrom] = useState(fyDates(fy0).from); const [to, setTo] = useState(fyDates(fy0).to);
  const [type, setType] = useState('pnl'); const { busy, err, run } = useAct();
  const pickFY = (y: number) => { setFy(y); const d = fyDates(y); setFrom(d.from); setTo(d.to); };
  const t = TYPES.find((x) => x[0] === type)!; const builder = t[2];
  const pnl = useQuery({ queryKey: ['pnl', from, to], queryFn: () => get<any>(`/admin/bi/pnl?from=${from}&to=${to}`) });
  const q = useQuery({ queryKey: ['rep', builder, from, to], queryFn: () => get<any>(`/admin/reports/${builder}?from=${from}&to=${to}`) });
  const cell = (c: any, v: any) => c.money ? inr(v) : typeof v === 'string' && /^[a-z_]+$/.test(v) && ['status', 'slot', 'method', 'category', 'function_type', 'type', 'preference'].includes(c.key) ? (v === 'upi' ? 'UPI' : label(v)) : String(v ?? '');
  const p = pnl.data, s = p?.summary;
  const fySel = [fy0, fy0 - 1, fy0 - 2].includes(fy) && from === fyDates(fy).from && to === fyDates(fy).to ? String(fy) : '';
  return <AdminPage perm="reports.view" onRefresh={() => { pnl.refetch(); q.refetch(); }} refreshing={pnl.isRefetching}><H1>Reports</H1><Err e={err} />
    <Field l="Financial year (Apr–Mar)"><Select value={fySel} onChange={(v) => v && pickFY(Number(v))} options={[['', 'Custom range'], ...[fy0, fy0 - 1, fy0 - 2].map((y) => [String(y), `FY ${y}-${String(y + 1).slice(2)}`] as [string, string])]} /></Field>
    <Row><Field l="From"><DateInput value={from} onChange={setFrom} /></Field><Field l="To"><DateInput value={to} onChange={setTo} /></Field></Row>
    <Panel title={`Profit & Loss · ${p?.label ?? '…'}`} icon="reports">
      {pnl.isLoading ? <Loading /> : pnl.error ? <Err e={pnl.error} /> : <View style={{ gap: 10 }}>
        <Kpis items={[['Total revenue', inr(s.revenue)], ['Direct event costs', inr(s.directCosts)], ['Gross profit', inr(s.grossProfit), s.grossProfit < 0 ? 'dn' : 'up'], ['Operating expenses', inr(s.operatingExpenses)], ['Net profit', inr(s.netProfit), s.netProfit < 0 ? 'dn' : 'up'], ['Profit margin', `${s.margin}%`]]} />
        <Kpis items={[['Total bookings', String(p.yearView.totalBookings)], ['Confirmed revenue', inr(p.yearView.confirmedRevenue)], ['Collected', inr(p.yearView.collected)], ['Outstanding balance', inr(p.yearView.outstanding)], ['Expenses', inr(p.yearView.expenses)]]} />
        <H4>Monthly performance</H4>
        <GroupBars labels={p.monthly.map((m: any) => new Date(m.month + '-01T00:00').toLocaleDateString('en-IN', { month: 'short' }))} series={[{ name: 'Revenue', color: CH.green, data: p.monthly.map((m: any) => m.revenue) }, { name: 'Expenses', color: CH.rose, data: p.monthly.map((m: any) => m.expenses) }]} />
        <H4>Expenses by category</H4>
        {p.byCategory.length ? <Row wrap style={{ gap: 14 }}><Donut center={'₹' + compact(p.byCategory.reduce((a: number, c: any) => a + c.amount, 0))} size={120} parts={p.byCategory.map((c: any, i: number) => ({ name: label(c.category), value: c.amount, color: CAT_COL[i % CAT_COL.length] }))} />
          <View style={{ flex: 1, minWidth: 150, gap: 5 }}>{p.byCategory.slice(0, 7).map((c: any, i: number) => <Row key={c.category}><View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: CAT_COL[i % CAT_COL.length] }} /><Tx s={12.5} style={{ flex: 1 }}>{c.category === 'staff_wages' ? 'Staff wages' : label(c.category)}</Tx><B s={12.5}>{inr(c.amount)}</B></Row>)}</View></Row> : <Empty>No expenses recorded.</Empty>}
        <H4>Event-wise profitability (actual recorded expenses)</H4>
        {p.events.length ? p.events.map((e: any) => <Rec key={e.id}><Between><B>{e.booking_no}</B><Muted>{fmtDate(e.event_date)}</Muted></Between><Muted>{e.customer_name} · {label(e.function_type)}</Muted>
          <Kpis items={[['Revenue', inr(e.revenue)], ['Estimated cost', e.estimated_cost != null ? inr(e.estimated_cost) : '—'], ['Actual expenses', e.costKnown ? inr(e.actual_cost) : 'none yet'], ['Profit', e.costKnown ? `${inr(e.profit)} · ${e.margin}%` : '—', e.costKnown ? (e.profit < 0 ? 'dn' : 'up') : null]]} /></Rec>) : <Empty>No completed events in this period.</Empty>}
        {p.notes.map((n: string) => <Muted key={n}>• {n}</Muted>)}</View>}
    </Panel>
    <B s={19} style={{ color: T.g1 }}>All reports</B>
    <Chips items={TYPES.map(([k, l]) => [k, l])} value={type} onChange={(k) => { setType(k); if (TYPES.find((x) => x[0] === k)?.[3]) pickFY(fy0); }} />
    <Row wrap>{(['pdf', 'xlsx', 'csv'] as const).map((f) => <Btn key={f} small disabled={busy} title={`Export ${f === 'xlsx' ? 'Excel' : f.toUpperCase()}`} onPress={() => run(() => download(`/admin/reports/${builder}?from=${from}&to=${to}&format=${f}`, `kannan-${type}-${from}_${to}.${f}`))} />)}</Row>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : <Card title={t[1] + (t[3] ? ` · FY ${fy}-${String(fy + 1).slice(2)}` : '')}>
      {!q.data.rows.length ? <Empty>No records in this period.</Empty> : <>
        {q.data.rows.map((r: any, i: number) => <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderColor: T.line, paddingVertical: 8, gap: 2 }}>
          {q.data.columns.map((c: any, k: number) => <Between key={c.key} style={{ flexWrap: 'nowrap' }}><Muted s={11.5}>{c.label}</Muted><Tx s={k === 0 ? 13.5 : 12.5} style={{ flexShrink: 1, textAlign: 'right', fontFamily: k === 0 || c.money ? 'Poppins_600SemiBold' : undefined }}>{cell(c, r[c.key])}</Tx></Between>)}</View>)}
        {q.data.totals && <View style={{ backgroundColor: T.kpi, borderRadius: 12, padding: 10, gap: 2 }}><B style={{ color: T.g1 }}>Total</B>{q.data.columns.filter((c: any) => q.data.totals[c.key] !== undefined).map((c: any) => <Between key={c.key}><Muted>{c.label}</Muted><B s={13}>{cell(c, q.data.totals[c.key])}</B></Between>)}</View>}</>}
    </Card>}
  </AdminPage>;
}
