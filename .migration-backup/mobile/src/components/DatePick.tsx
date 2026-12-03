import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { C, F } from '../theme';
const pad = (n: number) => String(n).padStart(2, '0'); const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function DatePick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const now = new Date(); const today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const init = value ? new Date(value + 'T00:00:00') : now; const [ym, setYm] = useState({ y: init.getFullYear(), m: init.getMonth() });
  const first = new Date(ym.y, ym.m, 1).getDay(), days = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const nav = (d: number) => setYm(({ y, m }) => { const n = new Date(y, m + d, 1); return { y: n.getFullYear(), m: n.getMonth() }; });
  return (
    <View style={{ backgroundColor: '#FFFDF5', borderRadius: 18, borderWidth: 1.2, borderColor: C.line, padding: 12, marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Pressable onPress={() => nav(-1)} hitSlop={10}><Text style={{ fontSize: 24, color: C.maroon }}>‹</Text></Pressable>
        <Text style={{ fontFamily: F.display, fontSize: 22, color: C.maroon }}>{MONTHS[ym.m]} {ym.y}</Text>
        <Pressable onPress={() => nav(1)} hitSlop={10}><Text style={{ fontSize: 24, color: C.maroon }}>›</Text></Pressable></View>
      <View style={{ flexDirection: 'row' }}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: F.bodyMed, fontSize: 11, color: C.inkSoft }}>{d}</Text>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => { const v = d ? iso(ym.y, ym.m, d) : ''; const past = !!d && v < today; const sel = v === value;
          return <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>{d ? <Pressable disabled={past} onPress={() => onChange(v)} style={{ flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? C.maroon : 'transparent', borderWidth: v === today ? 1.2 : 0, borderColor: C.gold, opacity: past ? 0.3 : 1 }}><Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: sel ? '#FFE9A8' : C.ink }}>{d}</Text></Pressable> : null}</View>; })}
      </View>
    </View>
  );
}
