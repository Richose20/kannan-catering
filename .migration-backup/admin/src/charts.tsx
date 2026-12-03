import { useId } from 'react';
export const C = { green: '#1F6B3C', green2: '#2E8B57', gold: '#C9A227', amber: '#E3A33B', blue: '#5B83B0', rose: '#C86F7B', purple: '#8A74B8', grey: '#9A978C', ink: '#2B2A22' };
const compact = (n: number) => n >= 1e7 ? (n / 1e7).toFixed(1).replace('.0', '') + 'Cr' : n >= 1e5 ? (n / 1e5).toFixed(1).replace('.0', '') + 'L' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'k' : String(Math.round(n));
export { compact };

/** Smooth area/line chart. Responsive: scales to its container via viewBox. */
export function LineArea({ data, labels, color = C.green, h = 150, fmt = compact, tipFmt }: { data: number[]; labels: string[]; color?: string; h?: number; fmt?: (n: number) => string; tipFmt?: (n: number, l: string) => string }) {
  const id = useId().replace(/:/g, ''); const W = 360, L = 34, R = 10, T = 12, B = 22, iw = W - L - R, ih = h - T - B;
  const max = Math.max(...data, 1), step = data.length > 1 ? iw / (data.length - 1) : 0;
  const pts = data.map((v, i) => [L + i * step, T + ih - (v / max) * ih] as const);
  const path = pts.map(([x, y], i) => (i ? `L${x},${y}` : `M${x},${y}`)).join(' ');
  const every = Math.max(1, Math.ceil(labels.length / 5));
  return <svg viewBox={`0 0 ${W} ${h}`} className="lc" role="img" preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
    {[0, .5, 1].map((t) => <g key={t}><line x1={L} x2={W - R} y1={T + ih - ih * t} y2={T + ih - ih * t} stroke="#E7DFC8" strokeDasharray="3 4" /><text x={L - 5} y={T + ih - ih * t + 3} textAnchor="end" fontSize="9" fill="#8B8570">{fmt(max * t)}</text></g>)}
    {pts.length > 1 && <path d={`${path} L${pts[pts.length - 1][0]},${T + ih} L${pts[0][0]},${T + ih} Z`} fill={`url(#${id})`} />}
    <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={data.length > 16 ? 0 : 3} fill="#fff" stroke={color} strokeWidth="1.6"><title>{tipFmt ? tipFmt(data[i], labels[i]) : `${labels[i]}: ${fmt(data[i])}`}</title></circle>)}
    {labels.map((l, i) => i % every === 0 && <text key={i} x={L + i * step} y={h - 6} textAnchor="middle" fontSize="9" fill="#8B8570">{l}</text>)}
  </svg>;
}

/** Grouped bars (e.g. revenue vs expenses per month). */
export function GroupBars({ labels, series, h = 160 }: { labels: string[]; series: { name: string; color: string; data: number[] }[]; h?: number }) {
  const W = 360, L = 34, R = 6, T = 10, B = 22, iw = W - L - R, ih = h - T - B; const max = Math.max(...series.flatMap((s) => s.data), 1);
  const gw = iw / labels.length, bw = Math.min(14, (gw - 6) / series.length);
  return <svg viewBox={`0 0 ${W} ${h}`} className="lc" role="img">
    {[0, .5, 1].map((t) => <g key={t}><line x1={L} x2={W - R} y1={T + ih - ih * t} y2={T + ih - ih * t} stroke="#E7DFC8" strokeDasharray="3 4" /><text x={L - 5} y={T + ih - ih * t + 3} textAnchor="end" fontSize="9" fill="#8B8570">{compact(max * t)}</text></g>)}
    {labels.map((l, i) => <g key={i}>{series.map((s, k) => { const v = s.data[i] ?? 0, bh = Math.max(v > 0 ? 2 : 0, (v / max) * ih), x = L + i * gw + (gw - bw * series.length) / 2 + k * bw;
      return <rect key={k} x={x} y={T + ih - bh} width={bw - 1.5} height={bh} rx="3" fill={s.color}><title>{`${l} · ${s.name}: ₹${Math.round(v).toLocaleString('en-IN')}`}</title></rect>; })}
      <text x={L + i * gw + gw / 2} y={h - 6} textAnchor="middle" fontSize="9" fill="#8B8570">{l}</text></g>)}
  </svg>;
}

/** Donut with centre label. */
export function Donut({ parts, center, sub, size = 132 }: { parts: { name: string; value: number; color: string }[]; center: string; sub?: string; size?: number }) {
  const tot = parts.reduce((a, p) => a + p.value, 0), r = 46, c = 2 * Math.PI * r; let off = 0;
  return <svg viewBox="0 0 120 120" width={size} height={size} role="img">
    <circle cx="60" cy="60" r={r} fill="none" stroke="#EFE8D2" strokeWidth="13" />
    {tot > 0 && parts.map((p, i) => { const len = (p.value / tot) * c, el = <circle key={i} cx="60" cy="60" r={r} fill="none" stroke={p.color} strokeWidth="13" strokeDasharray={`${Math.max(0, len - 1.5)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" strokeLinecap="butt"><title>{p.name}: {p.value}</title></circle>; off += len; return el; })}
    <text x="60" y={sub ? 58 : 65} textAnchor="middle" fontSize="19" fontWeight="800" fill={C.ink}>{center}</text>{sub && <text x="60" y="74" textAnchor="middle" fontSize="8.5" fill="#8B8570">{sub}</text>}
  </svg>;
}

/** Progress ring (e.g. collection progress). */
export function Ring({ pct, color = C.green, size = 120, label }: { pct: number; color?: string; size?: number; label?: string }) {
  const r = 46, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={`${p}%`}><circle cx="60" cy="60" r={r} fill="none" stroke="#EFE8D2" strokeWidth="12" />
    <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} transform="rotate(-90 60 60)" style={{ transition: 'stroke-dasharray .9s cubic-bezier(.2,.8,.2,1)' }} />
    <text x="60" y={label ? 59 : 66} textAnchor="middle" fontSize="22" fontWeight="800" fill={C.ink}>{Math.round(p)}%</text>{label && <text x="60" y="76" textAnchor="middle" fontSize="8.5" fill="#8B8570">{label}</text>}</svg>;
}
