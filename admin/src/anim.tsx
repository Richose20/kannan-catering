import { useEffect, useRef, useState } from 'react';
/** Smoothly counts a number up (ease-out), re-runs when the target changes. */
export function useCountUp(target: number, ms = 1100) {
  const [v, setV] = useState(0); const from = useRef(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); return; }
    const a = from.current, t0 = performance.now(); let raf = 0;
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 4); setV(a + (target - a) * e); if (p < 1) raf = requestAnimationFrame(tick); else from.current = target; };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
export const Count = ({ value, money = false }: { value: number; money?: boolean }) => {
  const v = useCountUp(value); const n = Math.round(v);
  return <>{money ? '₹' + n.toLocaleString('en-IN') : n.toLocaleString('en-IN')}</>;
};
