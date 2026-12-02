import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { get, inr as inrRaw, fmtDate, label } from '../api';
const inr = (n: number) => inrRaw(Math.round(n));
import { Badge, Empty, Err, Loading } from '../ui';
import { Icon } from '../icons';
import { Count } from '../anim';
import { useAuth } from '../auth';
import { LineArea, GroupBars, Donut, Ring, C, compact } from '../charts';
import thali from '../img/hero-thali.jpg';
import mandapam from '../img/mandapam.jpg';

const RANGES: [string, string][] = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['fy', 'Financial year'], ['custom', 'Custom']];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Small / medium widget tile: icon chip, one number, caption, optional footnote. Clicking opens the module with the filter applied. */
function W({ icon, tone, n, money, cap, foot, to, i = 0 }: { icon: string; tone: string; n: number; money?: boolean; cap: string; foot?: ReactNode; to?: string; i?: number }) {
  const nav = useNavigate();
  return <button className={`w w-${tone}`} style={{ animationDelay: `${i * 40}ms` }} onClick={() => to && nav(to)} aria-label={`${cap}: ${n}`}>
    <span className="wic"><Icon n={icon} size={18} /></span><span className="wn"><Count value={n} money={money} /></span><span className="wc">{cap}</span>{foot && <span className="wf">{foot}</span>}</button>;
}
const Panel = ({ title, icon, right, children, cls = '' }: { title: string; icon?: string; right?: ReactNode; children: ReactNode; cls?: string }) =>
  <section className={`panel ${cls}`}><header><h3>{icon && <i><Icon n={icon} size={16} /></i>}{title}</h3>{right && <div className="row">{right}</div>}</header>{children}</section>;
const Delta = ({ v }: { v: number }) => <span className={`delta ${v < 0 ? 'dn' : 'up'}`}>{v < 0 ? '↓' : '↑'} {Math.abs(v)}%</span>;

export default function Dashboard() {
  const nav = useNavigate(); const { me } = useAuth();
  const [range, setRange] = useState('month'); const [from, setFrom] = useState(iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1))); const [to, setTo] = useState(iso(new Date()));
  const qs = range === 'custom' ? `range=custom&from=${from}&to=${to}` : `range=${range}`;
  const q = useQuery({ queryKey: ['bi', qs], queryFn: () => get(`/admin/bi/dashboard?${qs}`), placeholderData: (p) => p, refetchInterval: 30_000 });
  const ins = useQuery({ queryKey: ['bi-insights'], queryFn: () => get('/admin/bi/insights') });
  if (q.isLoading) return <Loading />; if (q.error) return <Err e={q.error} />;
  const d = q.data, c = d.counts, f = d.finance, s = d.series, t = c.today;
  const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const colPct = f.expectedRevenue > 0 ? Math.min(100, Math.round((f.collected / f.expectedRevenue) * 100)) : 0;
  const mon: any[] = s.monthly; const veg = s.foodPref.reduce((a: number, x: any) => a + (x.pref === 'veg' ? x.count : 0), 0), nv = s.foodPref.reduce((a: number, x: any) => a + (x.pref === 'non_veg' ? x.count : 0), 0), both = s.foodPref.reduce((a: number, x: any) => a + (x.pref === 'both' ? x.count : 0), 0);
  const stat: Record<string, string> = { submitted: C.blue, under_review: C.blue, quote_sent: C.amber, changes_requested: C.amber, quote_approved: C.purple, confirmed: C.green, completed: C.grey, cancelled: C.rose };
  const reqTot = s.requestStatus.reduce((a: number, x: any) => a + x.count, 0);
  const trendL = s.trend.map((x: any) => x.day.slice(8)); const trendV = s.trend.map((x: any) => x.revenue);
  const todayDelta = f.todayRevenuePrev > 0 ? Math.round(((f.todayRevenue - f.todayRevenuePrev) / f.todayRevenuePrev) * 100) : 0;
  const first = (me?.name ?? '').split(' ')[0];
  // mini calendar (current month) with status dots
  const now = new Date(), y = now.getFullYear(), m = now.getMonth(), lead = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const byDay: Record<string, string[]> = {}; d.calendar.forEach((e: any) => (byDay[e.date] ??= []).push(e.status));
  const dot: Record<string, string> = { request_pending: C.blue, quote_sent: C.amber, approved: C.purple, confirmed: C.green, completed: C.grey, cancelled: C.rose };

  return <div className="dash">
    <div className="dbar">
      <div className="seg" role="tablist" aria-label="Period">{RANGES.map(([k, l]) => <button key={k} role="tab" aria-selected={range === k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>)}</div>
      {range === 'custom' && <div className="row"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" /><input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" /></div>}
      <span className="muted small">{d.range.label} · {fmtDate(d.range.from)} – {fmtDate(d.range.to)}</span>
    </div>

    <section className="banner" style={{ backgroundImage: `linear-gradient(95deg,#0B3B21 0%,#0E4A29 46%,rgba(14,74,41,.35) 72%,rgba(14,74,41,0) 100%),url(${thali})` }}>
      <div><div className="g1">{greet},</div><h1>{me?.name || 'Admin'}</h1><p>Here’s your catering business overview for today.</p>
        <span className="datepill"><Icon n="calendar" size={16} />{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</span></div>
      {first && <div className="spark" aria-hidden />}
    </section>

    {/* Financial overview */}
    <Panel title="Business Overview" icon="chart" right={<Link to="/reports" className="more">Reports <Icon n="chevron" size={14} /></Link>} cls="fin">
      <div className="fin-grid">
        <div className="fin-main"><div className="wc">Expected revenue</div><div className="big"><Count value={f.expectedRevenue} money /></div>
          <div className="prog" role="img" aria-label={`Collected ${colPct}%`}><i className="p1" style={{ width: `${colPct}%` }} /><i className="p2" style={{ width: `${100 - colPct}%` }} /></div>
          <div className="plegend"><span><b className="d1" />Collected <b>{inr(f.collected)}</b> ({colPct}%)</span><span><b className="d2" />Pending <b>{inr(f.pending)}</b> ({f.expectedRevenue > 0 ? 100 - colPct : 0}%)</span></div></div>
        <div className="fin-side">
          {([['money', 'Expected profit', f.expectedProfit, 'gold'], ['expenses', 'Total expenses', f.expenses, 'rose'], ['trend', 'Actual profit', f.actualProfit, f.actualProfit < 0 ? 'rose' : 'green'], ['percent', 'Profit margin', null, 'gold']] as const).map(([ic, l, v, tn]) =>
            <div className={`mini w-${tn}`} key={l}><span className="wic"><Icon n={ic} size={16} /></span><div><span className="wc">{l}</span><b>{v === null ? `${f.profitMargin}%` : inr(v)}</b></div></div>)}
        </div>
      </div>
      <div className="fin-foot"><span>Confirmed booking value <b>{inr(f.confirmedBookingValue)}</b></span><span>Collected <b>{inr(f.collected)}</b></span><span>Events in period <b>{f.events}</b></span></div>
    </Panel>

    {/* Booking statistics */}
    <div className="wgrid g5">
      <W i={0} icon="requests" tone="blue" n={c.totalRequests} cap="Total requests" foot={<>↑ {t.requests} today</>} to="/requests" />
      <W i={1} icon="clock" tone="amber" n={c.pendingQuotes} cap="Pending quotations" foot={<>↑ {t.pendingQuotes} today</>} to="/requests?status=pending" />
      <W i={2} icon="check" tone="green" n={c.approvedQuotes} cap="Approved quotations" foot={<>↑ {t.approvedQuotes} today</>} to="/requests?status=quote_approved" />
      <W i={3} icon="calendar" tone="green" n={c.confirmedBookings} cap="Confirmed bookings" foot={<>↑ {t.confirmed} today</>} to="/bookings?filter=confirmed" />
      <W i={4} icon="bell" tone="blue" n={c.newRequests} cap="New requests" foot="Needs review" to="/requests?status=submitted" />
    </div>
    <div className="wgrid g5">
      <W i={5} icon="sun" tone="gold" n={c.upcomingEvents} cap="Upcoming events" to="/bookings?filter=upcoming" />
      <W i={6} icon="star" tone="grey" n={c.completedEvents} cap="Completed events" to="/bookings?filter=completed" />
      <W i={7} icon="requests" tone="rose" n={c.cancelledBookings} cap="Cancelled bookings" to="/bookings?filter=cancelled" />
      <W i={8} icon="users" tone="rose" n={c.totalCustomers} cap="Total customers" foot={<>↑ {t.newCustomersMonth} this month</>} to="/customers" />
      <W i={9} icon="star" tone="green" n={c.returningCustomers} cap="Returning customers" foot={<>↑ {t.returningMonth} this month</>} to="/customers" />
    </div>
    <div className="wgrid g3">
      <W i={10} icon="plate" tone="gold" n={c.todaysEvents} cap="Today’s events" foot={`${t.morning}× Morning · ${t.afternoon}× Afternoon · ${t.evening}× Evening`} to="/calendar" />
      <W i={11} icon="rupee" tone="green" n={f.todayRevenue} money cap="Today’s collections" foot={f.todayRevenuePrev > 0 ? <Delta v={todayDelta} /> : 'Payments received today'} to="/payments" />
      <W i={12} icon="money" tone="amber" n={f.pending} money cap="Pending collection" foot="Balance on bookings in period" to="/bookings?filter=payment_pending" />
    </div>

    <div className="two">
      <Panel title="Revenue Trend" icon="trend" right={<span className="muted small">{d.range.label}</span>}>
        {trendV.some((v: number) => v > 0) ? <LineArea data={trendV} labels={trendL} tipFmt={(v, l) => `${l}: ${inr(v)}`} /> : <Empty>No payments received in this period.</Empty>}</Panel>
      <Panel title="Upcoming Events" icon="calendar" right={<Link to="/bookings?filter=upcoming" className="more">View all <Icon n="chevron" size={14} /></Link>}>
        {d.upcoming.length ? <ul className="evs">{d.upcoming.map((u: any) => <li key={u.id}><button onClick={() => nav(`/calendar?date=${u.event_date}`)}>
          <span className="evd"><b>{u.event_date.slice(8)}</b><small>{new Date(u.event_date + 'T00:00').toLocaleDateString('en-IN', { month: 'short' })}</small></span>
          <span className="evi"><b>{u.booking_no}</b><span>{label(u.function_type)} – {u.customer_name}</span><small>{label(u.slot)} · {u.guest_count} guests · {label(u.food_pref)}</small></span><Badge s={u.status} /></button></li>)}</ul> : <Empty>No upcoming confirmed events.</Empty>}</Panel>
    </div>

    <Panel title="Today’s Schedule" icon="clock" right={<span className="muted small">{fmtDate(iso(new Date()))}</span>}>
      {d.todays.length ? <div className="sched">{d.todays.map((e: any) => <Link key={e.id} to={`/bookings/${e.id}/workspace`} className={`sl s-${e.slot}`}><b>{label(e.slot)}</b><span>{e.customer_name} · {label(e.function_type)}</span><small>{e.venue_name} · {e.guest_count} guests · {label(e.food_pref)}</small><small>{inr(e.paid)} of {inr(e.total)} paid</small></Link>)}</div> : <Empty>No events scheduled for today.</Empty>}</Panel>

    <div className="two">
      <Panel title="Revenue vs Expenses" icon="chart" right={<span className="legend2"><b className="d1" />Revenue<b className="d3" />Expenses</span>}>
        <GroupBars labels={mon.map((x) => x.label)} series={[{ name: 'Revenue', color: C.green, data: mon.map((x) => x.revenue) }, { name: 'Expenses', color: C.rose, data: mon.map((x) => x.expenses) }]} /></Panel>
      <Panel title="Profit Trend" icon="trend" right={<span className="muted small">Last 12 months</span>}>
        <LineArea data={mon.map((x) => x.revenue - x.expenses)} labels={mon.map((x) => x.label)} color={C.gold} tipFmt={(v, l) => `${l}: ${inr(v)}`} /></Panel>
    </div>
    <div className="three">
      <Panel title="Booking Growth" icon="calendar"><LineArea h={120} data={mon.map((x) => x.bookings)} labels={mon.map((x) => x.label)} color={C.green2} fmt={(n) => String(Math.round(n))} tipFmt={(v, l) => `${l}: ${v} booking(s)`} /></Panel>
      <Panel title="Customer Growth" icon="users"><LineArea h={120} data={mon.map((x) => x.customers)} labels={mon.map((x) => x.label)} color={C.blue} fmt={(n) => String(Math.round(n))} tipFmt={(v, l) => `${l}: ${v} new customer(s)`} /></Panel>
      <Panel title="Collection Progress" icon="money"><div className="center-col"><Ring pct={colPct} label="collected" /><span className="muted small">{inr(f.collected)} of {inr(f.expectedRevenue)}</span></div></Panel>
    </div>
    <div className="two">
      <Panel title="Veg vs Non-Veg Demand" icon="plate">
        <div className="donut-row"><Donut center={String(veg + nv + both)} sub="requests" parts={[{ name: 'Veg', value: veg, color: C.green2 }, { name: 'Non-Veg', value: nv, color: C.rose }, { name: 'Both', value: both, color: C.amber }]} />
          <ul className="lg"><li><b style={{ background: C.green2 }} />Veg <em>{veg}</em></li><li><b style={{ background: C.rose }} />Non-Veg <em>{nv}</em></li><li><b style={{ background: C.amber }} />Veg + Non-Veg <em>{both}</em></li></ul></div></Panel>
      <Panel title="Request Status" icon="requests">
        <div className="donut-row"><Donut center={String(reqTot)} sub="total" parts={s.requestStatus.map((x: any) => ({ name: label(x.status), value: x.count, color: stat[x.status] ?? C.grey }))} />
          <ul className="lg">{s.requestStatus.map((x: any) => <li key={x.status}><b style={{ background: stat[x.status] ?? C.grey }} />{label(x.status)} <em>{x.count}</em></li>)}</ul></div></Panel>
    </div>

    <div className="two">
      <Panel title="Booking Calendar" icon="calendar" right={<Link to="/calendar" className="more">Open <Icon n="chevron" size={14} /></Link>}>
        <div className="mc"><div className="mch">{now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</div>
          <div className="mcg">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i} className="dw">{x}</span>)}{Array.from({ length: lead }, (_, i) => <span key={'b' + i} />)}
            {Array.from({ length: days }, (_, i) => { const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, ev = byDay[ds] ?? [];
              return <button key={i} className={`dc${i + 1 === now.getDate() ? ' today' : ''}`} onClick={() => nav(`/calendar?date=${ds}`)} aria-label={`${ds}: ${ev.length} event(s)`}><span>{i + 1}</span>{ev.length > 0 && <em>{ev.slice(0, 3).map((st, k) => <b key={k} style={{ background: dot[st] }} />)}{ev.length > 1 && <i>{ev.length}</i>}</em>}</button>; })}</div>
          <div className="legend3">{([['request_pending', 'Request'], ['quote_sent', 'Quote sent'], ['approved', 'Approved'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled']] as const).map(([k, l]) => <span key={k}><b style={{ background: dot[k] }} />{l}</span>)}</div></div></Panel>
      <Panel title="Business Insights" icon="bolt">
        {ins.isLoading ? <Loading /> : ins.error ? <Err e={ins.error} /> : <InsightBody i={ins.data} />}</Panel>
    </div>

    <Panel title="Recent Requests" icon="requests" right={<Link to="/requests" className="more">View all <Icon n="chevron" size={14} /></Link>}>
      {d.recent.length ? <div className="tablewrap"><table><thead><tr><th>ID</th><th>Customer</th><th>Function</th><th>Date</th><th className="r">Guests</th><th>Status</th></tr></thead><tbody>
        {d.recent.map((r: any) => <tr key={r.id}><td><Link to={`/requests/${r.id}`}>{r.request_no}</Link></td><td>{r.customer_name}</td><td>{label(r.function_type)}</td><td>{fmtDate(r.event_date)}</td><td className="r">{r.guest_count}</td><td><Badge s={r.status} /></td></tr>)}</tbody></table></div> : <Empty>No requests yet.</Empty>}</Panel>

    <Panel title="Quick Actions" icon="bolt"><div className="qa">
      {([['requests', 'New Request', '/requests'], ['calendar', 'Add Booking', '/calendar'], ['money', 'Add Expense', '/expenses?new=1'], ['menu', 'Add Menu', '/menu'], ['reports', 'Generate Report', '/reports']] as const).map(([ic, l, to], i) =>
        <Link key={l} to={to} className={`qa${i}`}><Icon n={ic} size={22} />{l}</Link>)}</div></Panel>

    <Link to="/calendar" className="season" style={{ backgroundImage: `linear-gradient(90deg,rgba(255,248,225,0) 0%,rgba(255,248,225,.92) 46%),url(${mandapam})` }}><span><b>Wedding Season</b><small>Plan your special moments with us</small></span><Icon n="chevron" size={22} /></Link>
    <p className="note">{d.definitions.expectedRevenue} Collected: {d.definitions.collected} Profit figures: {d.definitions.actualProfit}</p>
  </div>;
}

function InsightBody({ i }: { i: any }) {
  const nav = useNavigate();
  return <div className="ins">
    <div className="kpis"><div><span>Avg guests / event</span><b>{i.averageGuests}</b></div><div><span>Avg booking value</span><b>{inr(i.averageBookingValue)}</b></div>
      <div><span>Repeat customers</span><b>{i.repeatCustomerPct}%</b></div><div><span>Booking growth (mo)</span><b>{i.monthlyGrowth.pct === null ? '—' : `${i.monthlyGrowth.pct > 0 ? '+' : ''}${i.monthlyGrowth.pct}%`}</b></div></div>
    <div className="kpis"><div><span>Outstanding balances</span><b>{inr(i.outstanding)}</b></div>
      <div><span>Most profitable</span><b className="ta sm">{i.mostProfitable ? `${i.mostProfitable.booking_no} · ${inr(i.mostProfitable.profit)}` : '—'}</b></div>
      <div><span>Lowest profit</span><b className="ta sm">{i.leastProfitable ? `${i.leastProfitable.booking_no} · ${inr(i.leastProfitable.profit)}` : '—'}</b></div></div>
    {i.popularDishes.length > 0 && <><h4>Most selected dishes</h4><div className="chips">{i.popularDishes.slice(0, 6).map((d: any) => <span key={d.name} className="chip ta">{d.name} <em>{d.count}</em></span>)}</div></>}
    {i.popularPackages.length > 0 && <><h4>Most popular menus</h4><div className="chips">{i.popularPackages.map((d: any) => <span key={d.name} className="chip ta">{d.name} <em>{d.count}</em></span>)}</div></>}
    <h4>Alerts</h4>{i.alerts.length ? <ul className="alerts">{i.alerts.slice(0, 6).map((a: any, k: number) => <li key={k} className={a.level}><button onClick={() => a.link && nav(a.link)}>{a.text}</button></li>)}</ul> : <p className="muted small">Nothing needs attention right now.</p>}
    <p className="muted small">{i.note}</p>
  </div>;
}
