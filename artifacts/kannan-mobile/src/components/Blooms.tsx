import { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withDelay, withSpring, withRepeat, withSequence, withTiming, Easing, interpolate } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Path, Circle, Ellipse, G, Line } from 'react-native-svg';

/* Procedurally drawn, layered flowers (marigold, rose, jasmine, lotus).
   Each flower is split into 3 depth layers that bloom one after another and tumble in 3D, so the
   bloom reads as a real flower opening rather than a flat sticker. */
export type Kind = 'marigold' | 'rose' | 'jasmine' | 'lotus';
let uid = 0;
const petal = (len: number, wid: number, pointy: boolean) => pointy
  ? `M0 0 C ${wid} ${-len * 0.25}, ${wid * 0.8} ${-len * 0.85}, 0 ${-len} C ${-wid * 0.8} ${-len * 0.85}, ${-wid} ${-len * 0.25}, 0 0 Z`
  : `M0 0 C ${wid * 1.15} ${-len * 0.15}, ${wid * 1.25} ${-len * 0.95}, 0 ${-len} C ${-wid * 1.25} ${-len * 0.95}, ${-wid * 1.15} ${-len * 0.15}, 0 0 Z`;
const ring = (n: number, off: number, d: string, fill: string, stroke?: string, op = 1) => {
  const m = /\s0 (-[\d.]+) C/.exec(d); const len = m ? -parseFloat(m[1]) : 30;
  return Array.from({ length: n }, (_, i) => <G key={i} rotation={off + (360 / n) * i} origin="0, 0">
    <Path d={d} fill={fill} stroke={stroke} strokeWidth={0.6} opacity={op} />
    <Path d={`M0 ${-len * 0.08} Q ${len * 0.03} ${-len * 0.5} 0 ${-len * 0.8}`} stroke="rgba(255,255,255,0.38)" strokeWidth={0.7} fill="none" />
    <Path d={`M${-len * 0.12} ${-len * 0.1} Q ${-len * 0.2} ${-len * 0.5} ${-len * 0.06} ${-len * 0.86}`} stroke="rgba(0,0,0,0.12)" strokeWidth={0.8} fill="none" />
    <Ellipse cx={0} cy={-len * 0.9} rx={len * 0.07} ry={len * 0.1} fill="rgba(255,255,255,0.22)" />
  </G>);
};
const VB = '-50 -50 100 100';

function Layers({ kind, id }: { kind: Kind; id: string }): [React.ReactNode, React.ReactNode, React.ReactNode] {
  const g = (n: string) => `url(#${id}${n})`;
  const grad = (n: string, a: string, b: string, c: string) => (
    <LinearGradient id={id + n} x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor={a} /><Stop offset="0.55" stopColor={b} /><Stop offset="1" stopColor={c} /></LinearGradient>);
  if (kind === 'marigold') return [
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('o', '#C45A00', '#F28A0C', '#FFC93A')}</Defs>{ring(16, 0, petal(46, 11, false), g('o'), '#B04A00')}</Svg>,
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('m', '#D86A00', '#FF9F1C', '#FFD35C')}</Defs>{ring(14, 12, petal(35, 10, false), g('m'), '#C25A00')}</Svg>,
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('i', '#E07800', '#FFB020', '#FFE17A')}<RadialGradient id={id + 'c'} cx="50%" cy="45%" r="55%"><Stop offset="0" stopColor="#FFF3B0" /><Stop offset="1" stopColor="#E8A200" /></RadialGradient></Defs>
      {ring(12, 0, petal(24, 8, false), g('i'), '#D07000')}{ring(9, 20, petal(14, 6, false), g('i'), '#D07000')}<Circle r="5.5" fill={g('c')} /></Svg>];
  if (kind === 'rose') return [
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('o', '#7A0A24', '#C2185B', '#F06292')}</Defs>{ring(6, 0, petal(44, 22, false), g('o'), '#6A0820')}</Svg>,
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('m', '#8E0F2D', '#D81B60', '#FF80AB')}</Defs>{ring(5, 36, petal(33, 19, false), g('m'), '#780A24')}</Svg>,
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('i', '#9C1236', '#E91E63', '#FFB3C8')}</Defs>{ring(4, 20, petal(22, 14, false), g('i'), '#8A1030')}{ring(3, 60, petal(12, 8, false), g('i'), '#8A1030')}
      <Path d="M-5 0 C-5 -7 5 -7 5 0 C5 6 -3 6 -3 1 C-3 -2 2 -2 2 0" fill="none" stroke="#6A0820" strokeWidth="1.4" strokeLinecap="round" /></Svg>];
  if (kind === 'jasmine') return [
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('o', '#E7DFC8', '#FFFDF5', '#FFFFFF')}</Defs>{ring(5, 0, petal(46, 14, true), g('o'), '#D9CFB4')}</Svg>,
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('m', '#EFE7D0', '#FFFFFF', '#FFFFFF')}</Defs>{ring(5, 36, petal(36, 12, true), g('m'), '#DDD2B6')}</Svg>,
    <Svg viewBox={VB} width="100%" height="100%"><Defs><RadialGradient id={id + 'c'} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFE680" /><Stop offset="1" stopColor="#E8B800" /></RadialGradient></Defs>
      <Circle r="8" fill="#F5E9A8" opacity="0.9" /><Circle r="5" fill={g('c')} />{Array.from({ length: 8 }, (_, i) => <Circle key={i} cx={Math.cos((i / 8) * 6.283) * 3} cy={Math.sin((i / 8) * 6.283) * 3} r="0.9" fill="#B88A00" />)}</Svg>];
  return [ // lotus
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('o', '#E91E8C', '#F8A5C8', '#FFF0F6')}</Defs>{ring(8, 0, petal(47, 13, true), g('o'), '#C2185B')}</Svg>,
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('m', '#E0197F', '#FF8FC0', '#FFF6FA')}</Defs>{ring(8, 22, petal(37, 12, true), g('m'), '#B0166A')}</Svg>,
    <Svg viewBox={VB} width="100%" height="100%"><Defs>{grad('i', '#D81B7A', '#FF6FAE', '#FFE9F2')}<RadialGradient id={id + 'c'} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFF59D" /><Stop offset="1" stopColor="#F9A825" /></RadialGradient></Defs>
      {ring(6, 0, petal(26, 9, true), g('i'), '#B0166A')}{ring(5, 30, petal(15, 6, true), g('i'), '#B0166A')}<Circle r="6" fill={g('c')} /></Svg>];
}

/** One 3D flower. Blooms (layers spring open, outer first), then tumbles gently in perspective. */
export function Flower3D({ kind, size, delay = 0, tilt = 1, spin = 1, style }: { kind: Kind; size: number; delay?: number; tilt?: number; spin?: number; style?: object }) {
  const id = useRef(`f${++uid}_`).current;
  const layers = useMemo(() => Layers({ kind, id }), [kind, id]);
  const a = useSharedValue(0), b = useSharedValue(0), c = useSharedValue(0), t = useSharedValue(0);
  useEffect(() => {
    const sp = { damping: 9, stiffness: 90, mass: 0.9 };
    a.value = withDelay(delay, withSpring(1, sp)); b.value = withDelay(delay + 140, withSpring(1, sp)); c.value = withDelay(delay + 300, withSpring(1, sp));
    t.value = withDelay(delay + 500, withRepeat(withSequence(withTiming(1, { duration: 3200 + (delay % 5) * 300, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 3200 + (delay % 5) * 300, easing: Easing.inOut(Easing.sin) })), -1));
  }, []);
  const root = useAnimatedStyle(() => ({ transform: [{ perspective: 650 }, { rotateX: `${interpolate(t.value, [0, 1], [-16, 16]) * tilt}deg` }, { rotateY: `${interpolate(t.value, [0, 1], [18, -18]) * tilt}deg` }, { rotateZ: `${interpolate(t.value, [0, 1], [-5, 5]) * spin}deg` }, { translateY: interpolate(t.value, [0, 1], [-2, 3]) }] }));
  const L = (v: { value: number }, from: number) => useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.6), transform: [{ scale: interpolate(v.value, [0, 1], [0.05, 1]) }, { rotateZ: `${interpolate(v.value, [0, 1], [from, 0])}deg` }] }));
  const sa = L(a, -70), sb = L(b, 60), sc = L(c, -40);
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(1, a.value) }));
  const fill = { position: 'absolute' as const, width: size, height: size };
  return (
    <Animated.View pointerEvents="none" style={[{ width: size, height: size }, style, root]}>
      <Animated.View style={[{ position: 'absolute', left: size * 0.1, top: size * 0.16, width: size * 0.8, height: size * 0.8, borderRadius: size, backgroundColor: 'rgba(40,10,0,0.28)' }, shade]} />
      <Animated.View style={[fill, sa]}>{layers[0]}</Animated.View>
      <Animated.View style={[fill, { transform: [{ translateY: -size * 0.012 }] }, sb]}>{layers[1]}</Animated.View>
      <Animated.View style={[fill, { transform: [{ translateY: -size * 0.025 }] }, sc]}>{layers[2]}</Animated.View>
      <Animated.View style={[{ position: 'absolute', left: size * 0.2, top: size * 0.12, width: size * 0.34, height: size * 0.2, borderRadius: size, backgroundColor: 'rgba(255,255,255,0.2)', transform: [{ rotate: '-28deg' }] }, shade]} />
    </Animated.View>
  );
}

/** A leaf, drawn so it can sit behind flower clusters. */
export function Leaf({ size = 70, rotate = 0, color = '#1E7A3A', style }: { size?: number; rotate?: number; color?: string; style?: object }) {
  return (
    <View pointerEvents="none" style={[{ width: size, height: size * 0.5, transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <Svg viewBox="0 0 100 50" width="100%" height="100%"><Defs><LinearGradient id="lf" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#0E4D28" /><Stop offset="1" stopColor={color} /></LinearGradient></Defs>
        <Path d="M2 25 C25 -6 70 -2 98 25 C70 52 25 56 2 25 Z" fill="url(#lf)" /><Path d="M4 25 L96 25" stroke="#BFE3B4" strokeWidth="1.2" opacity="0.7" /></Svg>
    </View>);
}

/** Hanging strand of jasmine buds + marigold discs with a rose drop; swings like a pendulum. */
export function HangingStrand({ length, phase = 0, depth = 1, rose = true }: { length: number; phase?: number; depth?: number; rose?: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withDelay(phase, withRepeat(withSequence(withTiming(1, { duration: 2600 + phase % 700, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 2600 + phase % 700, easing: Easing.inOut(Easing.sin) })), -1, true)); }, []);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.value * (2.6 / Math.max(depth, 0.6))}deg` }] }));
  const w = 30 * depth, n = Math.floor(length / (13 * depth));
  const id = useRef(`s${++uid}_`).current;
  return (
    <Animated.View pointerEvents="none" style={[{ width: w, height: length, alignItems: 'center', transformOrigin: 'top center' as never, opacity: 0.55 + 0.45 * depth }, s]}>
      <Svg width={w} height={length} viewBox={`0 0 30 ${length / depth}`}>
        <Defs><RadialGradient id={id + 'j'} cx="40%" cy="35%" r="70%"><Stop offset="0" stopColor="#FFFFFF" /><Stop offset="1" stopColor="#E6DDBF" /></RadialGradient>
          <RadialGradient id={id + 'm'} cx="40%" cy="35%" r="70%"><Stop offset="0" stopColor="#FFD54F" /><Stop offset="1" stopColor="#EF6C00" /></RadialGradient></Defs>
        <Line x1="15" y1="0" x2="15" y2={length / depth - 20} stroke="#2E7D32" strokeWidth="1.4" />
        {Array.from({ length: n }, (_, i) => { const y = 7 + i * 13;
          return i % 4 === 3
            ? <G key={i}><Circle cx="15" cy={y} r="6.4" fill={`url(#${id}m)`} /><Circle cx="15" cy={y} r="2.4" fill="#FFE082" opacity="0.8" /></G>
            : <G key={i}><Ellipse cx="15" cy={y} rx="5.2" ry="6.8" fill={`url(#${id}j)`} stroke="#D6CBA8" strokeWidth="0.5" /><Path d={`M12 ${y + 6} L15 ${y + 9} L18 ${y + 6}`} fill="#7CB342" /></G>; })}
        {rose && <G><Circle cx="15" cy={length / depth - 11} r="9" fill="#C2185B" /><Circle cx="15" cy={length / depth - 11} r="5.5" fill="#E91E63" /><Path d={`M11 ${length / depth - 11} q4 -5 8 0 q-4 5 -6 1`} fill="none" stroke="#7A0A24" strokeWidth="1" /></G>}
      </Svg>
    </Animated.View>);
}

/** Twinkling gold sparkle. */
export function Sparkle({ x, y, size = 14, delay = 0 }: { x: number; y: number; size?: number; delay?: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 1100, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 600 })), -1)); }, []);
  const s = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: interpolate(t.value, [0, 1], [0.2, 1]) }, { rotate: `${t.value * 90}deg` }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y, width: size, height: size }, s]}><Svg viewBox="0 0 20 20" width="100%" height="100%"><Path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z" fill="#FFE08A" /></Svg></Animated.View>;
}
