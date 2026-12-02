// Native (react-native-svg) port of the uploaded admin charts.tsx. Tap a point/bar to read its value (replaces SVG <title> tooltips).
import { useId, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { CH, FONT, T } from './kit';

export const compact = (n: number) => n >= 1e7 ? (n / 1e7).toFixed(1).replace('.0', '') + 'Cr' : n >= 1e5 ? (n / 1e5).toFixed(1).replace('.0', '') + 'L' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'k' : String(Math.round(n));
const Tip = ({ t }: { t: string | null }) => <Text style={{ minHeight: 16, fontFamily: FONT.med, fontSize: 11, color: T.soft, textAlign: 'center' }}>{t ?? ' '}</Text>;
// SVG DOM nodes use click handlers; native responder props produce web LogBox errors.
const chartPress = (action: () => void) => Platform.OS === 'web' ? { onClick: action } : { onPress: action };

export function LineArea({ data, labels, color = CH.green, h = 150, fmt = compact, tipFmt }: { data: number[]; labels: string[]; color?: string; h?: number; fmt?: (n: number) => string; tipFmt?: (n: number, l: string) => string }) {
  const id = 'la' + useId().replace(/[^a-zA-Z0-9]/g, ''); const [sel, setSel] = useState<number | null>(null);
  const W = 360, L = 34, R = 10, Tp = 12, B = 22, iw = W - L - R, ih = h - Tp - B;
  const max = Math.max(...data, 1), step = data.length > 1 ? iw / (data.length - 1) : 0;
  const pts = data.map((v, i) => [L + i * step, Tp + ih - (Math.max(0, v) / max) * ih] as const);
  const path = pts.map(([x, y], i) => (i ? `L${x},${y}` : `M${x},${y}`)).join(' ');
  const every = Math.max(1, Math.ceil(labels.length / 5));
  return <View><Svg viewBox={`0 0 ${W} ${h}`} style={{ width: '100%', aspectRatio: W / h }}>
    <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0.28} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient></Defs>
    {[0, 0.5, 1].map((t) => <G key={t}><Line x1={L} x2={W - R} y1={Tp + ih - ih * t} y2={Tp + ih - ih * t} stroke="#E7DFC8" strokeDasharray="3 4" /><SvgText x={L - 5} y={Tp + ih - ih * t + 3} textAnchor="end" fontSize="9" fill="#8B8570">{fmt(max * t)}</SvgText></G>)}
    {pts.length > 1 && <Path d={`${path} L${pts[pts.length - 1][0]},${Tp + ih} L${pts[0][0]},${Tp + ih} Z`} fill={`url(#${id})`} />}
    {pts.length > 0 && <Path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
    {pts.map(([x, y], i) => <G key={i}><Circle cx={x} cy={y} r={data.length > 16 && sel !== i ? 0 : 3} fill="#fff" stroke={color} strokeWidth={1.6} />
      <Rect x={x - Math.max(step, 8) / 2} y={Tp} width={Math.max(step, 8)} height={ih} fill="transparent" {...chartPress(() => setSel(i))} /></G>)}
    {labels.map((l, i) => i % every === 0 ? <SvgText key={i} x={L + i * step} y={h - 6} textAnchor="middle" fontSize="9" fill="#8B8570">{l}</SvgText> : null)}
  </Svg><Tip t={sel == null ? null : tipFmt ? tipFmt(data[sel], labels[sel]) : `${labels[sel]}: ${fmt(data[sel])}`} /></View>;
}

export function GroupBars({ labels, series, h = 160 }: { labels: string[]; series: { name: string; color: string; data: number[] }[]; h?: number }) {
  const [sel, setSel] = useState<string | null>(null);
  const W = 360, L = 34, R = 6, Tp = 10, B = 22, iw = W - L - R, ih = h - Tp - B; const max = Math.max(...series.flatMap((s) => s.data), 1);
  const gw = iw / Math.max(1, labels.length), bw = Math.min(14, (gw - 6) / series.length);
  return <View><Svg viewBox={`0 0 ${W} ${h}`} style={{ width: '100%', aspectRatio: W / h }}>
    {[0, 0.5, 1].map((t) => <G key={t}><Line x1={L} x2={W - R} y1={Tp + ih - ih * t} y2={Tp + ih - ih * t} stroke="#E7DFC8" strokeDasharray="3 4" /><SvgText x={L - 5} y={Tp + ih - ih * t + 3} textAnchor="end" fontSize="9" fill="#8B8570">{compact(max * t)}</SvgText></G>)}
    {labels.map((l, i) => <G key={i}>{series.map((s, k) => { const v = s.data[i] ?? 0, bh = Math.max(v > 0 ? 2 : 0, (Math.max(0, v) / max) * ih), x = L + i * gw + (gw - bw * series.length) / 2 + k * bw;
      return <Rect key={k} x={x} y={Tp + ih - bh} width={Math.max(1, bw - 1.5)} height={bh} rx={3} fill={s.color} {...chartPress(() => setSel(`${l} · ${s.name}: ₹${Math.round(v).toLocaleString('en-IN')}`))} />; })}
      <SvgText x={L + i * gw + gw / 2} y={h - 6} textAnchor="middle" fontSize="9" fill="#8B8570">{l}</SvgText></G>)}
  </Svg><Tip t={sel} /></View>;
}

export function Donut({ parts, center, sub, size = 132 }: { parts: { name: string; value: number; color: string }[]; center: string; sub?: string; size?: number }) {
  const tot = parts.reduce((a, p) => a + p.value, 0), r = 46, c = 2 * Math.PI * r; let off = 0;
  return <Svg viewBox="0 0 120 120" width={size} height={size}>
    <Circle cx="60" cy="60" r={r} fill="none" stroke="#EFE8D2" strokeWidth={13} />
    {tot > 0 && parts.map((p, i) => { const len = (p.value / tot) * c; const el = <Circle key={i} cx="60" cy="60" r={r} fill="none" stroke={p.color} strokeWidth={13} strokeDasharray={`${Math.max(0, len - 1.5)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" />; off += len; return el; })}
    <SvgText x="60" y={sub ? 58 : 65} textAnchor="middle" fontSize="19" fontWeight="800" fill={CH.ink}>{center}</SvgText>{sub ? <SvgText x="60" y="74" textAnchor="middle" fontSize="8.5" fill="#8B8570">{sub}</SvgText> : null}
  </Svg>;
}

export function Ring({ pct, color = CH.green, size = 120, label }: { pct: number; color?: string; size?: number; label?: string }) {
  const r = 46, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return <Svg viewBox="0 0 120 120" width={size} height={size}><Circle cx="60" cy="60" r={r} fill="none" stroke="#EFE8D2" strokeWidth={12} />
    <Circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth={12} strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} transform="rotate(-90 60 60)" />
    <SvgText x="60" y={label ? 59 : 66} textAnchor="middle" fontSize="22" fontWeight="800" fill={CH.ink}>{`${Math.round(p)}%`}</SvgText>{label ? <SvgText x="60" y="76" textAnchor="middle" fontSize="8.5" fill="#8B8570">{label}</SvgText> : null}</Svg>;
}
