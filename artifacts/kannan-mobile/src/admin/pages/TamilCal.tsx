import { useState } from 'react';
import { Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { FONT, T, get } from '../kit';
import { AlertBox, B, Between, Btn, Err, H1, Loading, Muted, Row, Ta } from '../ui';
import { AdminPage } from '../Shell';
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export default function TamilCal() {
  const now = new Date(); const [y, setY] = useState(now.getFullYear()); const [m, setM] = useState(now.getMonth() + 1);
  const q = useQuery({ queryKey: ['tcal', y, m], queryFn: () => get(`/admin/tamil-calendar?year=${y}&month=${m}`) });
  const step = (n: number) => { const d = new Date(y, m - 1 + n, 1); setY(d.getFullYear()); setM(d.getMonth() + 1); };
  const days: any[] = q.data?.days ?? []; const off = days.length ? (new Date(days[0].date + 'T00:00:00').getDay() + 6) % 7 : 0; const today = new Date().toISOString().slice(0, 10);
  const tm = [...new Set(days.map((d) => d.tamilMonth + '|' + d.tamilMonthTa))].map((s) => s.split('|'));
  const cell = { width: `${100 / 7}%` as const };
  return <AdminPage perm="calendar.view" onRefresh={() => q.refetch()} refreshing={q.isRefetching}><H1>Tamil Calendar</H1>
    <Between><Row><Btn small title="‹" onPress={() => step(-1)} /><Btn small title="Today" onPress={() => { setY(now.getFullYear()); setM(now.getMonth() + 1); }} /><Btn small title="›" onPress={() => step(1)} /></Row><B s={16} style={{ color: T.g1 }}>{MON[m - 1]} {y}</B></Between>
    {tm.length > 0 && <Ta s={12.5} style={{ color: T.soft }}>{tm.map(([e, t]) => `${e} (${t})`).join(' / ')}</Ta>}
    {q.data?.note && <AlertBox kind="info">{q.data.note}</AlertBox>}<Err e={q.error} />{q.isLoading && <Loading />}
    {days.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', backgroundColor: T.ivory, borderRadius: 16, borderWidth: 1, borderColor: T.line, overflow: 'hidden' }}>
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <View key={d} style={[cell, { alignItems: 'center', paddingVertical: 6 }]}><Muted s={11}>{d}</Muted></View>)}
      {Array.from({ length: off }, (_, i) => <View key={'o' + i} style={cell} />)}
      {days.map((d) => <View key={d.date} style={[cell, { minHeight: 92, padding: 3, borderTopWidth: 1, borderColor: T.line, backgroundColor: d.date === today ? 'rgba(31,107,60,0.08)' : 'transparent' }]}>
        <Between style={{ flexWrap: 'nowrap' }}><Text style={{ fontFamily: FONT.bold, fontSize: 12, color: d.date === today ? T.g2 : T.ink }}>{Number(d.date.slice(8))}</Text><Text style={{ fontFamily: FONT.taB, fontSize: 9, color: T.gold }} numberOfLines={1}>{d.tamilDay === 1 ? `${d.tamilMonthTa} 1` : d.tamilDay}</Text></Between>
        <Ta s={8.5}>{d.tithiTa}</Ta><Ta s={8.5} style={{ color: T.soft }}>{d.nakshatraTa}</Ta><Muted s={8.5}>{d.paksha}</Muted></View>)}
    </View>}
    {days.length > 0 && <Muted>Each cell: Gregorian date, Tamil day (month name on day 1), tithi, nakshatra (taken at sunrise) and paksha. Sunrise {days[0].sunrise}, sunset {days[0].sunset} on the 1st (Chennai).</Muted>}
  </AdminPage>;
}
