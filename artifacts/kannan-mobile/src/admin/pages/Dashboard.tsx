// Native port of pages/Dashboard.tsx (BI dashboard) with the same ranges, tiles, panels and charts.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ImageBackground, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../store/auth';
import { CH, FONT, T, TONE, fmtDate, get, inr as inrRaw, iso, label, shadow } from '../kit';
import { Icon } from '../icons';
import { LineArea, GroupBars, Donut, Ring } from '../charts';
import { Badge, Between, B, Chips, DateInput, Empty, Err, Loading, Muted, Panel, Row, Ta, Tx } from '../ui';
import { AdminPage, useGo } from '../Shell';
import { Welcome } from '../Welcome';

const inr = (n: number) => inrRaw(Math.round(n));
const RANGES: [string, string][] = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['fy', 'Financial year'], ['custom', 'Custom']];
const IMG = { thali: require('../../../assets/img/hero-thali.jpg'), mandapam: require('../../../assets/img/mandapam.jpg') };

function useCountUp(target: number, ms = 1100) {
  const [v, setV] = useState(0); const from = useRef(0);
  useEffect(() => { const a = from.current, t0 = Date.now(); let raf = 0;
    const tick = () => { const p = Math.min(1, (Date.now() - t0) / ms), e = 1 - Math.pow(1 - p, 4); setV(a + (target - a) * e); if (p < 1) raf = requestAnimationFrame(tick); else from.current = target; };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [target, ms]);
  return v;
}
const Count = ({ value, money, style }: { value: number; money?: boolean; style?: object }) => { const n = Math.round(useCountUp(value)); return <Text style={style}>{money ? '₹' + n.toLocaleString('en-IN') : n.toLocaleString('en-IN')}</Text>; };

function W({ icon, tone, n, money, cap, foot, to, basis }: { icon: string; tone: string; n: number; money?: boolean; cap: string; foot?: ReactNode; to?: string; basis: string }) {
  const go = useGo(); const [tc, tb] = TONE[tone];
  return <Pressable accessibilityRole="button" accessibilityLabel={`${cap}: ${n}`} onPress={() => to && go(to)} style={({ pressed }) => [{ flexBasis: basis as any, flexGrow: 1, backgroundColor: T.ivory, borderRadius: 18, borderWidth: 1, borderColor: T.line, padding: 12, transform: [{ scale: pressed ? 0.97 : 1 }] }, shadow]}>
    <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: tb, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}><Icon n={icon} size={18} color={tc} /></View>
    <Count value={n} money={money} style={{ fontFamily: FONT.bold, fontSize: money ? 20 : 26, color: T.ink, letterSpacing: -0.5 }} />
    <Text style={{ fontFamily: FONT.med, fontSize: 12, color: T.soft, lineHeight: 15 }}>{cap}</Text>
    {foot ? <Text style={{ fontFamily: FONT.bold, fontSize: 11, color: tc, marginTop: 3 }}>{foot}</Text> : null}</Pressable>;
}
const More = ({ title, to }: { title: string; to: string }) => { const go = useGo(); return <Pressable accessibilityRole="link" onPress={() => go(to)} style={{ flexDirection: 'row', alignItems: 'center' }} hitSlop={8}><Text style={{ fontFamily: FONT.bold, fontSize: 12.5, color: T.g3 }}>{title}</Text><Icon n="chevron" size={14} color={T.g3} /></Pressable>; };
const Dot = ({ c }: { c: string }) => <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: c }} />;
const Legend = ({ items }: { items: [string, string, ReactNode?][] }) => <View style={{ gap: 6, flex: 1, minWidth: 140 }}>{items.map(([c, l, n]) => <Row key={l}><Dot c={c} /><Tx s={12.5} style={{ flex: 1 }}>{l}</Tx>{n != null && <B s={12.5}>{n}</B>}</Row>)}</View>;

export default function Dashboard() {
  const go = useGo(); const me = useAuth((s) => s.user); const { width } = useWindowDimensions();
  const [range, setRange] = useState('month'); const [from, setFrom] = useState(iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1))); const [to, setTo] = useState(iso(new Date()));
  const qs = range === 'custom' ? `range=custom&from=${from}&to=${to}` : `range=${range}`;
  const q = useQuery({ queryKey: ['bi', qs], queryFn: () => get(`/admin/bi/dashboard?${qs}`), placeholderData: (p: any) => p, refetchInterval: 30_000 });
  const ins = useQuery({ queryKey: ['bi-insights'], queryFn: () => get('/admin/bi/insights') });
  const wide = width >= 700; const b5 = wide ? '18%' : '45%'; const b3 = wide ? '30%' : '45%';
  const refresh = () => { q.refetch(); ins.refetch(); };
  if (q.isLoading) return <AdminPage perm="dashboard.view"><Loading /><Loading /></AdminPage>;
  if (q.error || !q.data) return <AdminPage perm="dashboard.view" onRefresh={refresh}><Err e={q.error} /><Pressable onPress={refresh}><B style={{ color: T.g3 }}>Retry</B></Pressable></AdminPage>;
  const d = q.data, c = d.counts, f = d.finance, s = d.series, t = c.today;
  const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const colPct = f.expectedRevenue > 0 ? Math.min(100, Math.round((f.collected / f.expectedRevenue) * 100)) : 0;
  const mon: any[] = s.monthly; const sumPref = (k: string) => s.foodPref.reduce((a: number, x: any) => a + (x.pref === k ? x.count : 0), 0); const veg = sumPref('veg'), nv = sumPref('non_veg'), both = sumPref('both');
  const stat: Record<string, string> = { submitted: CH.blue, under_review: CH.blue, quote_sent: CH.amber, changes_requested: CH.amber, quote_approved: CH.purple, confirmed: CH.green, completed: CH.grey, cancelled: CH.rose };
  const reqTot = s.requestStatus.reduce((a: number, x: any) => a + x.count, 0);
  const trendL = s.trend.map((x: any) => x.day.slice(8)); const trendV = s.trend.map((x: any) => x.revenue);
  const todayDelta = f.todayRevenuePrev > 0 ? Math.round(((f.todayRevenue - f.todayRevenuePrev) / f.todayRevenuePrev) * 100) : 0;
  const now = new Date(), y = now.getFullYear(), m = now.getMonth(), lead = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const byDay: Record<string, string[]> = {}; d.calendar.forEach((e: any) => (byDay[e.date] ??= []).push(e.status));
  const dot: Record<string, string> = { request_pending: CH.blue, quote_sent: CH.amber, approved: CH.purple, confirmed: CH.green, completed: CH.grey, cancelled: CH.rose };
  const two = (a: ReactNode, b: ReactNode) => <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}><View style={{ flex: wide ? 1 : undefined }}>{a}</View><View style={{ flex: wide ? 1 : undefined }}>{b}</View></View>;
  const slotTone: Record<string, [string, string, string]> = { morning: [T.g3, 'rgba(31,107,60,0.08)', T.g3], afternoon: [CH.gold, 'rgba(201,162,39,0.1)', '#A88415'], evening: ['#7A63AE', 'rgba(138,116,184,0.1)', '#7A63AE'] };

  return <AdminPage perm="dashboard.view" onRefresh={refresh} refreshing={q.isFetching && !q.isLoading}>
    <Welcome />
    <View style={{ gap: 8 }}>
      <Chips seg items={RANGES} value={range} onChange={setRange} />
      {range === 'custom' && <Row><View style={{ flex: 1 }}><DateInput value={from} onChange={setFrom} /></View><View style={{ flex: 1 }}><DateInput value={to} onChange={setTo} /></View></Row>}
      <Muted>{d.range.label} · {fmtDate(d.range.from)} – {fmtDate(d.range.to)}</Muted>
    </View>

    <ImageBackground source={IMG.thali} resizeMode="cover" imageStyle={{ borderRadius: 24, left: '35%' }} style={[{ borderRadius: 24, overflow: 'hidden', minHeight: 140, borderWidth: 1, borderColor: 'rgba(201,162,39,0.5)', backgroundColor: '#0E4A29' }, { shadowColor: '#082E19', shadowOpacity: 0.3, shadowRadius: 17, shadowOffset: { width: 0, height: 14 }, elevation: 6 }]}>
      <LinearGradient colors={['#0B3B21', '#0E4A29', 'rgba(14,74,41,0.35)', 'rgba(14,74,41,0)']} locations={[0, 0.46, 0.72, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ padding: 18, flex: 1, justifyContent: 'center' }}>
        <Text style={{ fontFamily: FONT.body, fontSize: 15, color: 'rgba(255,255,255,0.92)' }}>{greet},</Text>
        <Text style={{ fontFamily: FONT.display, fontSize: 24, color: '#fff', marginVertical: 2 }}>{me?.name || 'Admin'}</Text>
        <Text style={{ fontFamily: FONT.body, fontSize: 13.5, color: '#fff', maxWidth: 220, marginBottom: 10, opacity: 0.95 }}>Here’s your catering business overview for today.</Text>
        <View style={{ flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(230,196,92,0.6)', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 }}>
          <Icon n="calendar" size={16} color="#F5E7B4" /><Text style={{ fontFamily: FONT.med, fontSize: 12, color: '#fff' }}>{now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</Text></View>
      </LinearGradient></ImageBackground>

    <Panel title="Business Overview" icon="chart" right={<More title="Reports" to="/reports" />}>
      <Text style={{ fontFamily: FONT.med, fontSize: 13, color: T.soft }}>Expected revenue</Text>
      <Count value={f.expectedRevenue} money style={{ fontFamily: FONT.display, fontSize: 32, color: T.g1, marginVertical: 4 }} />
      <View accessibilityLabel={`Collected ${colPct}%`} style={{ flexDirection: 'row', height: 9, borderRadius: 5, overflow: 'hidden', backgroundColor: '#EFE8D2' }}><View style={{ width: `${colPct}%`, backgroundColor: CH.green }} /><View style={{ width: `${100 - colPct}%`, backgroundColor: CH.gold }} /></View>
      <View style={{ gap: 4, marginTop: 8 }}><Row><Dot c={CH.green} /><Tx s={12.5}>Collected <B s={12.5}>{inr(f.collected)}</B> ({colPct}%)</Tx></Row><Row><Dot c={CH.gold} /><Tx s={12.5}>Pending <B s={12.5}>{inr(f.pending)}</B> ({f.expectedRevenue > 0 ? 100 - colPct : 0}%)</Tx></Row></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderTopWidth: 1, borderStyle: 'dashed', borderColor: T.line, paddingTop: 12, marginTop: 12 }}>
        {([['money', 'Expected profit', f.expectedProfit, 'gold'], ['expenses', 'Total expenses', f.expenses, 'rose'], ['trend', 'Actual profit', f.actualProfit, f.actualProfit < 0 ? 'rose' : 'green'], ['percent', 'Profit margin', null, 'gold']] as const).map(([ic, l, v, tn]) =>
          <View key={l} style={{ flexBasis: '46%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: TONE[tn][1] }}>
            <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' }}><Icon n={ic} size={16} color={TONE[tn][0]} /></View>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: FONT.med, fontSize: 11.5, color: T.soft }}>{l}</Text><Text style={{ fontFamily: FONT.bold, fontSize: 15, color: T.ink }}>{v === null ? `${f.profitMargin}%` : inr(v)}</Text></View></View>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4, borderTopWidth: 1, borderStyle: 'dashed', borderColor: T.line, paddingTop: 10, marginTop: 12 }}>
        <Muted>Confirmed booking value <B s={12}>{inr(f.confirmedBookingValue)}</B></Muted><Muted>Collected <B s={12}>{inr(f.collected)}</B></Muted><Muted>Events in period <B s={12}>{f.events}</B></Muted></View>
    </Panel>

    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <W basis={b5} icon="requests" tone="blue" n={c.totalRequests} cap="Total requests" foot={`↑ ${t.requests} today`} to="/requests" />
      <W basis={b5} icon="clock" tone="amber" n={c.pendingQuotes} cap="Pending quotations" foot={`↑ ${t.pendingQuotes} today`} to="/requests?status=pending" />
      <W basis={b5} icon="check" tone="green" n={c.approvedQuotes} cap="Approved quotations" foot={`↑ ${t.approvedQuotes} today`} to="/requests?status=quote_approved" />
      <W basis={b5} icon="calendar" tone="green" n={c.confirmedBookings} cap="Confirmed bookings" foot={`↑ ${t.confirmed} today`} to="/bookings?filter=confirmed" />
      <W basis={b5} icon="bell" tone="blue" n={c.newRequests} cap="New requests" foot="Needs review" to="/requests?status=submitted" />
      <W basis={b5} icon="sun" tone="gold" n={c.upcomingEvents} cap="Upcoming events" to="/bookings?filter=upcoming" />
      <W basis={b5} icon="star" tone="grey" n={c.completedEvents} cap="Completed events" to="/bookings?filter=completed" />
      <W basis={b5} icon="requests" tone="rose" n={c.cancelledBookings} cap="Cancelled bookings" to="/bookings?filter=cancelled" />
      <W basis={b5} icon="users" tone="rose" n={c.totalCustomers} cap="Total customers" foot={`↑ ${t.newCustomersMonth} this month`} to="/customers" />
      <W basis={b5} icon="star" tone="green" n={c.returningCustomers} cap="Returning customers" foot={`↑ ${t.returningMonth} this month`} to="/customers" />
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <W basis={b3} icon="plate" tone="gold" n={c.todaysEvents} cap="Today’s events" foot={`${t.morning}× Morning · ${t.afternoon}× Afternoon · ${t.evening}× Evening`} to="/calendar" />
      <W basis={b3} icon="rupee" tone="green" n={f.todayRevenue} money cap="Today’s collections" foot={f.todayRevenuePrev > 0 ? `${todayDelta < 0 ? '↓' : '↑'} ${Math.abs(todayDelta)}%` : 'Payments received today'} to="/payments" />
      <W basis={b3} icon="money" tone="amber" n={f.pending} money cap="Pending collection" foot="Balance on bookings in period" to="/bookings?filter=payment_pending" />
    </View>

    {two(<Panel title="Revenue Trend" icon="trend" right={<Muted>{d.range.label}</Muted>}>
      {trendV.some((v: number) => v > 0) ? <LineArea data={trendV} labels={trendL} tipFmt={(v, l) => `${l}: ${inr(v)}`} /> : <Empty>No payments received in this period.</Empty>}</Panel>,
    <Panel title="Upcoming Events" icon="calendar" right={<More title="View all" to="/bookings?filter=upcoming" />}>
      {d.upcoming.length ? d.upcoming.map((u: any, i: number) => <Pressable key={u.id} accessibilityRole="button" onPress={() => go(`/calendar?date=${u.event_date}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderColor: 'rgba(176,141,32,0.18)' }}>
        <View style={{ width: 46, alignItems: 'center', paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(31,107,60,0.1)' }}><Text style={{ fontFamily: FONT.bold, fontSize: 17, color: T.g1 }}>{u.event_date.slice(8)}</Text><Text style={{ fontFamily: FONT.med, fontSize: 10.5, color: T.soft }}>{new Date(u.event_date + 'T00:00').toLocaleDateString('en-IN', { month: 'short' })}</Text></View>
        <View style={{ flex: 1 }}><B s={13}>{u.booking_no}</B><Tx s={12.5} n={1}>{label(u.function_type)} – {u.customer_name}</Tx><Muted s={11}>{label(u.slot)} · {u.guest_count} guests · {label(u.food_pref)}</Muted></View><Badge s={u.status} /></Pressable>) : <Empty>No upcoming confirmed events.</Empty>}</Panel>)}

    <Panel title="Today’s Schedule" icon="clock" right={<Muted>{fmtDate(iso(new Date()))}</Muted>}>
      {d.todays.length ? <View style={{ gap: 8 }}>{d.todays.map((e: any) => { const st = slotTone[e.slot] ?? slotTone.morning; return <Pressable key={e.id} accessibilityRole="button" onPress={() => go(`/bookings/${e.id}/workspace`)} style={{ padding: 12, borderRadius: 16, backgroundColor: st[1], borderLeftWidth: 4, borderColor: st[0], gap: 2 }}>
        <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: st[2], letterSpacing: 0.8 }}>{label(e.slot).toUpperCase()}</Text><Tx s={13.5}>{e.customer_name} · {label(e.function_type)}</Tx>
        <Muted s={11.5}>{e.venue_name} · {e.guest_count} guests · {label(e.food_pref)}</Muted><Muted s={11.5}>{inr(e.paid)} of {inr(e.total)} paid</Muted></Pressable>; })}</View> : <Empty>No events scheduled for today.</Empty>}</Panel>

    {two(<Panel title="Revenue vs Expenses" icon="chart" right={<Row><Dot c={CH.green} /><Muted>Revenue</Muted><Dot c={CH.rose} /><Muted>Expenses</Muted></Row>}>
      <GroupBars labels={mon.map((x) => x.label)} series={[{ name: 'Revenue', color: CH.green, data: mon.map((x) => x.revenue) }, { name: 'Expenses', color: CH.rose, data: mon.map((x) => x.expenses) }]} /></Panel>,
    <Panel title="Profit Trend" icon="trend" right={<Muted>Last 12 months</Muted>}>
      <LineArea data={mon.map((x) => x.revenue - x.expenses)} labels={mon.map((x) => x.label)} color={CH.gold} tipFmt={(v, l) => `${l}: ${inr(v)}`} /></Panel>)}
    <Panel title="Booking Growth" icon="calendar"><LineArea h={120} data={mon.map((x) => x.bookings)} labels={mon.map((x) => x.label)} color={CH.green2} fmt={(n) => String(Math.round(n))} tipFmt={(v, l) => `${l}: ${v} booking(s)`} /></Panel>
    <Panel title="Customer Growth" icon="users"><LineArea h={120} data={mon.map((x) => x.customers)} labels={mon.map((x) => x.label)} color={CH.blue} fmt={(n) => String(Math.round(n))} tipFmt={(v, l) => `${l}: ${v} new customer(s)`} /></Panel>
    <Panel title="Collection Progress" icon="money"><View style={{ alignItems: 'center', gap: 6 }}><Ring pct={colPct} label="collected" /><Muted>{inr(f.collected)} of {inr(f.expectedRevenue)}</Muted></View></Panel>
    {two(<Panel title="Veg vs Non-Veg Demand" icon="plate">
      <Row wrap style={{ gap: 14 }}><Donut center={String(veg + nv + both)} sub="requests" parts={[{ name: 'Veg', value: veg, color: CH.green2 }, { name: 'Non-Veg', value: nv, color: CH.rose }, { name: 'Both', value: both, color: CH.amber }]} />
        <Legend items={[[CH.green2, 'Veg', veg], [CH.rose, 'Non-Veg', nv], [CH.amber, 'Veg + Non-Veg', both]]} /></Row></Panel>,
    <Panel title="Request Status" icon="requests">
      <Row wrap style={{ gap: 14 }}><Donut center={String(reqTot)} sub="total" parts={s.requestStatus.map((x: any) => ({ name: label(x.status), value: x.count, color: stat[x.status] ?? CH.grey }))} />
        <Legend items={s.requestStatus.map((x: any) => [stat[x.status] ?? CH.grey, label(x.status), x.count])} /></Row></Panel>)}

    {two(<Panel title="Booking Calendar" icon="calendar" right={<More title="Open" to="/calendar" />}>
      <Text style={{ fontFamily: FONT.bold, fontSize: 14, color: T.g1, textAlign: 'center', marginBottom: 6 }}>{now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <View key={'h' + i} style={{ width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 }}><Muted s={11}>{x}</Muted></View>)}
        {Array.from({ length: lead }, (_, i) => <View key={'b' + i} style={{ width: `${100 / 7}%` }} />)}
        {Array.from({ length: days }, (_, i) => { const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, ev = byDay[ds] ?? []; const td = i + 1 === now.getDate();
          return <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${ds}: ${ev.length} event(s)`} onPress={() => go(`/calendar?date=${ds}`)} style={{ width: `${100 / 7}%`, height: 42, padding: 2 }}>
            <View style={{ flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: td ? T.g2 : ev.length ? 'rgba(201,162,39,0.10)' : 'transparent' }}>
              <Text style={{ fontFamily: FONT.med, fontSize: 12, color: td ? '#fff' : T.ink }}>{i + 1}</Text>
              {ev.length > 0 && <View style={{ flexDirection: 'row', gap: 2, marginTop: 1 }}>{ev.slice(0, 3).map((st, k) => <View key={k} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: dot[st] }} />)}</View>}</View></Pressable>; })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>{([['request_pending', 'Request'], ['quote_sent', 'Quote sent'], ['approved', 'Approved'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled']] as const).map(([k, l]) => <Row key={k} style={{ gap: 4 }}><Dot c={dot[k]} /><Muted s={11}>{l}</Muted></Row>)}</View>
    </Panel>,
    <Panel title="Business Insights" icon="bolt">{ins.isLoading ? <Loading /> : ins.error ? <Err e={ins.error} /> : <InsightBody i={ins.data} />}</Panel>)}

    <Panel title="Recent Requests" icon="requests" right={<More title="View all" to="/requests" />}>
      {d.recent.length ? d.recent.map((r: any, i: number) => <Pressable key={r.id} accessibilityRole="button" onPress={() => go(`/requests/${r.id}`)} style={{ paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderColor: 'rgba(176,141,32,0.18)', gap: 2 }}>
        <Between><B s={13} style={{ color: T.g3 }}>{r.request_no}</B><Badge s={r.status} /></Between><Tx s={13}>{r.customer_name} · {label(r.function_type)}</Tx><Muted>{fmtDate(r.event_date)} · {r.guest_count} guests</Muted></Pressable>) : <Empty>No requests yet.</Empty>}</Panel>

    <Panel title="Quick Actions" icon="bolt"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {([['requests', 'New Request', '/requests', 'rgba(46,139,87,0.13)', '#1F6B3C'], ['calendar', 'Add Booking', '/calendar', 'rgba(201,162,39,0.18)', '#8F6F0F'], ['money', 'Add Expense', '/expenses?new=1', 'rgba(227,163,59,0.18)', '#B7791F'], ['menu', 'Add Menu', '/menu', 'rgba(200,111,123,0.15)', '#B8525F'], ['reports', 'Generate Report', '/reports', 'rgba(138,116,184,0.15)', '#6A52A0']] as const).map(([ic, l, to, bg, fg]) =>
        <Pressable key={l} accessibilityRole="button" onPress={() => go(to)} style={({ pressed }) => ({ flexBasis: wide ? '18%' : '30%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: 16, backgroundColor: bg, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
          <Icon n={ic} size={22} color={fg} /><Text style={{ fontFamily: FONT.bold, fontSize: 12, color: fg, textAlign: 'center' }}>{l}</Text></Pressable>)}</View></Panel>

    <Pressable accessibilityRole="button" onPress={() => go('/calendar')} style={{ borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: T.line }}>
      <ImageBackground source={IMG.mandapam} resizeMode="cover" imageStyle={{ right: '45%' }} style={{ minHeight: 96, backgroundColor: '#FFF8E1' }}>
        <LinearGradient colors={['rgba(255,248,225,0)', 'rgba(255,248,225,0.92)']} locations={[0, 0.46]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', padding: 16, gap: 8 }}>
          <View style={{ alignItems: 'flex-end' }}><Text style={{ fontFamily: FONT.display, fontSize: 19, color: T.g1 }}>Wedding Season</Text><Muted>Plan your special moments with us</Muted></View><Icon n="chevron" size={22} color={T.g1} /></LinearGradient></ImageBackground></Pressable>
    <View style={{ backgroundColor: 'rgba(201,162,39,0.12)', borderRadius: 14, padding: 12 }}><Tx s={12} style={{ color: '#5C4B12' }}>{d.definitions.expectedRevenue} Collected: {d.definitions.collected} Profit figures: {d.definitions.actualProfit}</Tx></View>
  </AdminPage>;
}

function InsightBody({ i }: { i: any }) {
  const go = useGo(); const lv: Record<string, [string, string]> = { danger: ['rgba(214,69,69,0.10)', '#B23A3A'], warn: ['rgba(227,163,59,0.15)', '#8F5C0B'], info: ['rgba(91,131,176,0.12)', '#3E6390'] };
  const K = ({ l, v, ta }: { l: string; v: string; ta?: boolean }) => <View style={{ flexBasis: '45%', flexGrow: 1, backgroundColor: T.kpi, borderRadius: 14, padding: 10 }}><Muted s={11.5}>{l}</Muted>{ta ? <Ta bold s={12.5}>{v}</Ta> : <B s={16}>{v}</B>}</View>;
  return <View style={{ gap: 8 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><K l="Avg guests / event" v={String(i.averageGuests)} /><K l="Avg booking value" v={inr(i.averageBookingValue)} /><K l="Repeat customers" v={`${i.repeatCustomerPct}%`} />
      <K l="Booking growth (mo)" v={i.monthlyGrowth.pct === null ? '—' : `${i.monthlyGrowth.pct > 0 ? '+' : ''}${i.monthlyGrowth.pct}%`} /><K l="Outstanding balances" v={inr(i.outstanding)} />
      <K ta l="Most profitable" v={i.mostProfitable ? `${i.mostProfitable.booking_no} · ${inr(i.mostProfitable.profit)}` : '—'} /><K ta l="Lowest profit" v={i.leastProfitable ? `${i.leastProfitable.booking_no} · ${inr(i.leastProfitable.profit)}` : '—'} /></View>
    {i.popularDishes.length > 0 && <><B s={13} style={{ color: T.g1 }}>Most selected dishes</B><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{i.popularDishes.slice(0, 6).map((x: any) => <View key={x.name} style={{ flexDirection: 'row', gap: 4, backgroundColor: T.kpi, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}><Ta s={12}>{x.name}</Ta><B s={12} style={{ color: T.g3 }}>{x.count}</B></View>)}</View></>}
    {i.popularPackages.length > 0 && <><B s={13} style={{ color: T.g1 }}>Most popular menus</B><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{i.popularPackages.map((x: any) => <View key={x.name} style={{ flexDirection: 'row', gap: 4, backgroundColor: T.kpi, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}><Ta s={12}>{x.name}</Ta><B s={12} style={{ color: T.g3 }}>{x.count}</B></View>)}</View></>}
    <B s={13} style={{ color: T.g1 }}>Alerts</B>
    {i.alerts.length ? i.alerts.slice(0, 6).map((a: any, k: number) => { const c = lv[a.level] ?? lv.info; return <Pressable key={k} accessibilityRole="button" onPress={() => a.link && go(a.link)} style={{ backgroundColor: c[0], borderRadius: 12, padding: 10 }}><Tx s={12.5} style={{ color: c[1] }}>{a.text}</Tx></Pressable>; }) : <Muted>Nothing needs attention right now.</Muted>}
    <Muted>{i.note}</Muted>
  </View>;
}
