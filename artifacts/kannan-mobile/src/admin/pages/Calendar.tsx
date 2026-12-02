import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { BADGE, FONT, STATUSES, T, fmtDate, get, inr, iso, label } from '../kit';
import { AlertBox, B, Between, Btn, Chips, Empty, Err, H1, Kpis, Loading, MenuList, Muted, PrefBadge, Rec, Row, Tx } from '../ui';
import { AdminPage, useGo } from '../Shell';

type V = 'day' | 'week' | 'month' | 'year';
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const startWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const SC: Record<string, string> = { request_pending: '#5B83B0', quote_sent: '#8A74B8', approved: '#2E8B57', confirmed: '#145A32', completed: '#9A978C', cancelled: '#C86F7B', blocked: '#B3453C' };
const cell = { width: `${100 / 7}%` as const };

export default function CalendarPage() {
  const go = useGo(); const sp = useLocalSearchParams<{ date?: string }>(); const qd = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? '') ? sp.date! : null;
  const [v, setV] = useState<V>(qd ? 'day' : 'month'); const [cur, setCur] = useState(qd ? new Date(qd + 'T00:00:00') : new Date());
  let from: Date, to: Date;
  if (v === 'day') from = to = cur; else if (v === 'week') { from = startWeek(cur); to = addDays(from, 6); }
  else if (v === 'month') { from = startWeek(new Date(cur.getFullYear(), cur.getMonth(), 1)); to = addDays(from, 41); } else { from = new Date(cur.getFullYear(), 0, 1); to = new Date(cur.getFullYear(), 11, 31); }
  const q = useQuery({ queryKey: ['cal', iso(from), iso(to)], queryFn: () => get(`/admin/calendar?from=${iso(from)}&to=${iso(to)}`) });
  const events: any[] = q.data?.events ?? [], blocked: any[] = q.data?.blocked ?? [];
  const on = (d: string) => events.filter((e) => e.date === d); const blk = (d: string) => blocked.filter((b) => String(b.date).slice(0, 10) === d);
  const step = (n: number) => setCur(v === 'day' ? addDays(cur, n) : v === 'week' ? addDays(cur, 7 * n) : v === 'month' ? new Date(cur.getFullYear(), cur.getMonth() + n, 1) : new Date(cur.getFullYear() + n, 0, 1));
  const title = v === 'day' ? fmtDate(iso(cur)) : v === 'week' ? `${fmtDate(iso(from))} – ${fmtDate(iso(to))}` : v === 'month' ? `${MON[cur.getMonth()]} ${cur.getFullYear()}` : String(cur.getFullYear());
  const today = iso(new Date()); const openDay = (d: Date) => { setCur(d); setV('day'); };
  const Ev = ({ e, small }: { e: any; small?: boolean }) => <Pressable accessibilityRole="link" accessibilityLabel={`${e.customerName} · ${label(e.functionType)} · ${e.guests} guests`} onPress={() => go(`/requests/${e.requestId}`)}
    style={{ backgroundColor: SC[e.status] ?? T.soft, borderRadius: 6, paddingHorizontal: 4, paddingVertical: small ? 1 : 6, marginTop: 2 }}>
    <Text numberOfLines={1} style={{ fontFamily: FONT.med, fontSize: small ? 9 : 13, color: '#fff' }}><Text style={{ fontFamily: FONT.bold }}>{label(e.slot).slice(0, 3)}</Text> {e.customerName}{!e.slotFixed ? ' ?' : ''}</Text></Pressable>;
  return <AdminPage perm="calendar.view" onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
    <H1>Calendar</H1>
    <Chips seg items={(['day', 'week', 'month', 'year'] as V[]).map((x) => [x, label(x)])} value={v} onChange={(x) => setV(x as V)} />
    <Between><Row><Btn small title="‹" onPress={() => step(-1)} /><Btn small title="Today" onPress={() => setCur(new Date())} /><Btn small title="›" onPress={() => step(1)} /></Row><B s={16} style={{ color: T.g1 }}>{title}</B></Between>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{[...STATUSES, 'blocked'].map((s) => <Row key={s} style={{ gap: 4 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: SC[s] }} /><Muted s={11}>{label(s)}</Muted></Row>)}</View>
    <Err e={q.error} />{q.isLoading && <Loading />}
    {!q.isLoading && v === 'month' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', backgroundColor: T.ivory, borderRadius: 16, borderWidth: 1, borderColor: T.line, overflow: 'hidden' }}>
      {DOW.map((d) => <View key={d} style={[cell, { paddingVertical: 6, alignItems: 'center' }]}><Muted s={11}>{d}</Muted></View>)}
      {Array.from({ length: 42 }, (_, i) => { const d = addDays(from, i), k = iso(d); const es = on(k); const other = d.getMonth() !== cur.getMonth();
        return <Pressable key={k} accessibilityRole="button" accessibilityLabel={`${k}: ${es.length} event(s)`} onPress={() => openDay(d)} style={[cell, { minHeight: 74, padding: 2, borderTopWidth: 1, borderColor: T.line, opacity: other ? 0.45 : 1, backgroundColor: k === today ? 'rgba(31,107,60,0.08)' : 'transparent' }]}>
          <Text style={{ fontFamily: k === today ? FONT.bold : FONT.med, fontSize: 11.5, color: k === today ? T.g2 : T.ink }}>{d.getDate()}</Text>
          {blk(k).map((b) => <View key={b.id} style={{ backgroundColor: SC.blocked, borderRadius: 4, marginTop: 2, paddingHorizontal: 2 }}><Text numberOfLines={1} style={{ fontSize: 8.5, color: '#fff', fontFamily: FONT.med }}>Blocked</Text></View>)}
          {es.slice(0, 2).map((e) => <Ev key={e.requestId} e={e} small />)}{es.length > 2 && <Muted s={9}>+{es.length - 2} more</Muted>}</Pressable>; })}
    </View>}
    {!q.isLoading && v === 'week' && Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i), k = iso(d); return <Rec key={k}>
      <Pressable onPress={() => openDay(d)}><B style={{ color: k === today ? T.g2 : T.g1 }}>{DOW[i]} {d.getDate()}</B></Pressable>
      {blk(k).map((b) => <AlertBox key={b.id} kind="err">{`Blocked${b.slot ? ` · ${label(b.slot)}` : ''}${b.reason ? `: ${b.reason}` : ''}`}</AlertBox>)}
      {on(k).length ? on(k).map((e) => <Ev key={e.requestId} e={e} />) : <Muted>—</Muted>}</Rec>; })}
    {v === 'day' && <DayPanel date={iso(cur)} blocked={blk(iso(cur))} />}
    {!q.isLoading && v === 'year' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{MON.map((m, mi) => { const first = new Date(cur.getFullYear(), mi, 1), off = (first.getDay() + 6) % 7, n = new Date(cur.getFullYear(), mi + 1, 0).getDate();
      return <View key={m} style={{ flexBasis: Platform.OS === 'web' ? '30%' : '47%', flexGrow: 1, backgroundColor: T.ivory, borderRadius: 14, borderWidth: 1, borderColor: T.line, padding: 8 }}>
        <Pressable onPress={() => { setCur(first); setV('month'); }}><B s={13} style={{ color: T.g1, marginBottom: 4 }}>{m}</B></Pressable>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{DOW.map((d, j) => <View key={j} style={[cell, { alignItems: 'center' }]}><Muted s={8.5}>{d[0]}</Muted></View>)}{Array.from({ length: off }, (_, j) => <View key={'o' + j} style={cell} />)}
          {Array.from({ length: n }, (_, j) => { const k = iso(new Date(cur.getFullYear(), mi, j + 1)); const es = on(k); const top = es.length ? STATUSES.find((s) => es.some((e) => e.status === s)) : null; const b = blk(k).length > 0;
            return <Pressable key={k} onPress={() => openDay(new Date(k + 'T00:00:00'))} style={[cell, { aspectRatio: 1, padding: 1 }]}><View style={{ flex: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: top ? SC[top] : 'transparent', borderWidth: b ? 1 : 0, borderColor: SC.blocked }}>
              <Text style={{ fontSize: 9, fontFamily: FONT.med, color: top ? '#fff' : T.ink }}>{j + 1}</Text></View></Pressable>; })}</View></View>; })}</View>}
  </AdminPage>;
}

const STAT_LBL: Record<string, string> = { request_pending: 'Request pending', quote_sent: 'Quote sent', approved: 'Customer approved', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' };
function DayPanel({ date, blocked }: { date: string; blocked: any[] }) {
  const go = useGo();
  const q = useQuery({ queryKey: ['bi-day', date], queryFn: () => get(`/admin/bi/day?date=${date}`), refetchInterval: 30_000 });
  if (q.isLoading) return <Loading />; if (q.error) return <Err e={q.error} />; const d = q.data, t = d.totals;
  const when = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();
  return <View style={{ gap: 12 }}>
    {blocked.map((b) => <AlertBox key={b.id} kind="err">{`Blocked${b.slot ? ` (${label(b.slot)})` : ' (whole day)'}${b.reason ? `: ${b.reason}` : ''}`}</AlertBox>)}
    <View style={{ backgroundColor: T.g1, borderRadius: 20, padding: 14, gap: 10 }}><Text style={{ fontFamily: FONT.bold, color: T.goldl, letterSpacing: 1 }}>{when}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{([['Total events', String(t.events)], ['Total guests', t.guests.toLocaleString('en-IN')], ['Expected revenue', inr(t.expectedRevenue)], ['Collected', inr(t.collected)], ['Pending', inr(t.pending)]] as const).map(([l, val]) =>
        <View key={l} style={{ flexBasis: '30%', flexGrow: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 8 }}><Text style={{ fontFamily: FONT.body, fontSize: 11, color: 'rgba(255,255,255,0.75)' }}>{l}</Text><Text style={{ fontFamily: FONT.bold, fontSize: 15, color: l === 'Collected' ? '#8FE3A8' : l === 'Pending' ? '#F3B0A8' : '#fff' }}>{val}</Text></View>)}</View></View>
    {!d.events.length ? <Empty>No functions on this date.</Empty> : d.events.map((e: any) => { const bc = BADGE[e.status] ?? ['#EEE', T.ink]; return <Rec key={e.requestId}>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: SC[e.status] }} />
      <Between><Tx><B>{e.bookingNo ?? e.requestNo}</B> <Muted>{e.bookingNo ? e.requestNo : 'Request'}</Muted></Tx><View style={{ backgroundColor: bc[0], borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2 }}><Text style={{ fontFamily: FONT.bold, fontSize: 11, color: bc[1] }}>{STAT_LBL[e.status]}</Text></View></Between>
      <B s={16}>{e.customerName}</B><Row wrap><Tx s={12.5}>{label(e.functionType)}</Tx><Tx s={12.5}>{e.eventTime || label(e.time)}</Tx><Tx s={12.5}>{e.guests} guests</Tx><PrefBadge p={e.foodPref} /></Row>
      <Muted>{e.venue} · {e.customerPhone}</Muted>
      <B s={12.5} style={{ color: T.g1 }}>Selected menu</B><MenuList items={e.menu} max={4} />{e.specialInstructions ? <Muted>Note: {e.specialInstructions}</Muted> : null}
      <Kpis items={[['Quotation', e.quotation ? `${inr(e.quotation.total)} · v${e.quotation.version}` : '—'], ['Received', e.payment ? inr(e.payment.received) : '—'], ['Balance', e.payment ? inr(e.payment.balance) : '—']]} />
      <Row wrap><Btn small kind="ghost" title="Open request" onPress={() => go(`/requests/${e.requestId}`)} />{e.bookingId && <Btn small kind="ghost" title="Event workspace" onPress={() => go(`/bookings/${e.bookingId}/workspace`)} />}</Row></Rec>; })}
  </View>;
}
