import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { View, PanResponder } from 'react-native';
import Animated, { useSharedValue, useDerivedValue, useAnimatedStyle, withTiming, cancelAnimation, interpolate, Extrapolation, Easing, type SharedValue } from 'react-native-reanimated';

export const SLIDE_MS = 500; // every slide change takes exactly half a second

/** Wrapped signed distance of card i from the current position on a ring of n cards. */
const ring = (i: number, pos: number, n: number) => { 'worklet'; let d = (((i - pos) % n) + n) % n; if (d > n / 2) d -= n; return d; };

/**
 * Endless auto-scrolling banner. The cards sit on a ring, so the last slide glides into the first one
 * (no rewind). Auto-advances every `every` ms with a 0.5 s eased slide, can be dragged by hand, and each
 * card tilts, scales and parallaxes in 3D as it moves through the centre.
 */
export function LoopBanner<T>({ data, width, cardW, cardH, gap = 10, every = 2600, render }: {
  data: T[]; width: number; cardW: number; cardH: number; gap?: number; every?: number; render: (item: T, i: number, d: SharedValue<number>) => ReactNode;
}) {
  const n = data.length; const step = cardW + gap;
  const pos = useSharedValue(0); const idx = useRef(0); const hold = useRef(false); const resume = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const goTo = (k: number) => { idx.current = k; pos.value = withTiming(k, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) }); };

  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => { if (!hold.current) goTo(idx.current + 1); }, every);
    return () => { clearInterval(t); if (resume.current) clearTimeout(resume.current); };
  }, [n, every]);

  const pan = useMemo(() => { let base = 0; return PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 7 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { hold.current = true; if (resume.current) clearTimeout(resume.current); cancelAnimation(pos); base = pos.value; },
    onPanResponderMove: (_, g) => { pos.value = base - g.dx / step; },
    onPanResponderRelease: (_, g) => { goTo(Math.round(base - g.dx / step - g.vx * 0.9)); resume.current = setTimeout(() => (hold.current = false), 2500); },
    onPanResponderTerminate: () => { goTo(Math.round(pos.value)); hold.current = false; },
  }); }, [step]);

  return (
    <View>
      <View {...pan.panHandlers} style={{ width, height: cardH + 20, alignItems: 'center', justifyContent: 'center' }}>
        {data.map((d, i) => <Card key={i} i={i} n={n} pos={pos} W={width} cardW={cardW} cardH={cardH} step={step} render={render} item={d} />)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 2 }}>{data.map((_, i) => <Dot key={i} i={i} n={n} pos={pos} />)}</View>
    </View>);
}

function Card<T>({ i, n, pos, W, cardW, cardH, step, render, item }: { i: number; n: number; pos: SharedValue<number>; W: number; cardW: number; cardH: number; step: number; render: (item: T, i: number, d: SharedValue<number>) => ReactNode; item: T }) {
  const d = useDerivedValue(() => ring(i, pos.value, n));
  const s = useAnimatedStyle(() => {
    const p = d.value;
    return {
      opacity: interpolate(Math.abs(p), [0, 1, 1.6], [1, 0.6, 0], Extrapolation.CLAMP),
      transform: [{ perspective: 900 }, { translateX: p * step }, { rotateY: `${interpolate(p, [-1, 0, 1], [26, 0, -26], Extrapolation.CLAMP)}deg` }, { scale: interpolate(p, [-1, 0, 1], [0.86, 1, 0.86], Extrapolation.CLAMP) }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: (W - cardW) / 2, top: 10, width: cardW, height: cardH, borderRadius: 24, overflow: 'hidden' }, s]}>{render(item, i, d)}</Animated.View>;
}

function Dot({ i, n, pos }: { i: number; n: number; pos: SharedValue<number> }) {
  const s = useAnimatedStyle(() => { const a = Math.abs(ring(i, pos.value, n)); return { width: interpolate(a, [0, 1], [22, 8], Extrapolation.CLAMP), opacity: interpolate(a, [0, 1], [1, 0.5], Extrapolation.CLAMP) }; });
  return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: '#fff' }, s]} />;
}

/** Image that slides against the scroll for parallax depth. */
export function SlideImage({ d, w, children }: { d: SharedValue<number>; w: number; children: ReactNode }) {
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(d.value, [-1, 0, 1], [-w * 0.16, 0, w * 0.16], Extrapolation.CLAMP) }, { scale: 1.2 }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }, s]}>{children}</Animated.View>;
}
