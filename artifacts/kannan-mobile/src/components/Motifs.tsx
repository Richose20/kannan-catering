import { useEffect, useMemo } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence, withDelay, Easing, interpolate } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect, G } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { C } from '../theme';

/** Kuthu vilakku (brass lamp) with a flickering flame. */
export function KuthuVilakku({ size = 120 }: { size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true); }, []);
  const flame = useAnimatedStyle(() => ({ transform: [{ scaleY: interpolate(t.value, [0, 1], [0.92, 1.12]) }, { scaleX: interpolate(t.value, [0, 1], [1.05, 0.9]) }, { rotate: `${interpolate(t.value, [0, 1], [-4, 4])}deg` }], opacity: interpolate(t.value, [0, 1], [0.85, 1]) }));
  const glow = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [0, 1], [0.25, 0.5]), transform: [{ scale: interpolate(t.value, [0, 1], [0.95, 1.15]) }] }));
  const fw = size * 0.16;
  return (
    <View style={{ width: size, height: size * 1.5, alignItems: 'center' }}>
      <Animated.View style={[{ position: 'absolute', top: size * 0.02, width: size * 0.55, height: size * 0.55, borderRadius: size, backgroundColor: '#FFB300' }, glow]} />
      <Animated.View style={[{ marginTop: size * 0.12, width: fw, height: fw * 2.1, borderTopLeftRadius: fw, borderTopRightRadius: fw, borderBottomLeftRadius: fw, borderBottomRightRadius: fw, backgroundColor: '#FFC107', borderWidth: 2, borderColor: '#FF8F00', transformOrigin: 'bottom' as never }, flame]} />
      <Svg width={size} height={size * 1.2} viewBox="0 0 100 120" style={{ position: 'absolute', bottom: 0 }}>
        <Path d="M20 28 Q50 44 80 28 L72 40 Q50 50 28 40 Z" fill="#D4AF37" />
        <Rect x="46" y="44" width="8" height="40" fill="#C8A951" />
        <Circle cx="50" cy="60" r="7" fill="#D4AF37" /><Circle cx="50" cy="76" r="5" fill="#D4AF37" />
        <Path d="M26 112 Q50 82 74 112 Z" fill="#B8902B" /><Rect x="22" y="110" width="56" height="8" rx="4" fill="#D4AF37" />
      </Svg>
    </View>
  );
}

const PETALS = ['#FF9800', '#FFB300', '#FFFFFF', '#F57C00', '#FFF3E0'];
function Petal({ i, w, h, colors }: { i: number; w: number; h: number; colors: string[] }) {
  const p = useSharedValue(0);
  const cfg = useMemo(() => ({ x: ((i * 97) % 100) / 100 * w, dur: 6000 + (i % 5) * 1200, delay: (i * 430) % 4000, size: 8 + (i % 4) * 3, color: colors[i % colors.length], sway: 18 + (i % 3) * 10 }), [i, w]);
  useEffect(() => { p.value = withDelay(cfg.delay, withRepeat(withTiming(1, { duration: cfg.dur, easing: Easing.linear }), -1)); }, []);
  const s = useAnimatedStyle(() => ({ transform: [{ translateY: p.value * (h + 40) - 20 }, { translateX: Math.sin(p.value * Math.PI * 4 + i) * cfg.sway }, { rotate: `${p.value * 540}deg` }], opacity: interpolate(p.value, [0, 0.1, 0.9, 1], [0, 0.9, 0.9, 0]) }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: cfg.x, top: 0, width: cfg.size, height: cfg.size * 1.5, borderRadius: cfg.size, backgroundColor: cfg.color }, s]} />;
}
/** Falling marigold / jasmine petals (lightweight: 14 native-driven views). */
export function PetalFall({ count = 14, colors = PETALS }: { count?: number; colors?: string[] }) {
  const { width, height } = useWindowDimensions();
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{Array.from({ length: count }, (_, i) => <Petal key={i} i={i} w={width} h={height} colors={colors} />)}</View>;
}

/** Banana leaf that sways gently. */
export function BananaLeaf({ size = 140, flip = false, color = '#2E7D32' }: { size?: number; flip?: boolean; color?: string }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withRepeat(withSequence(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2600, easing: Easing.inOut(Easing.sin) })), -1); }, []);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${interpolate(t.value, [0, 1], [-3, 3]) * (flip ? -1 : 1)}deg` }, { scaleX: flip ? -1 : 1 }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ width: size, height: size * 0.6 }, s]}>
      <Svg width={size} height={size * 0.6} viewBox="0 0 200 120">
        <Path d="M4 100 Q60 10 196 20 Q150 80 4 100 Z" fill={color} /><Path d="M4 100 Q90 60 190 22" stroke="#C5E1A5" strokeWidth="3" fill="none" />
        {Array.from({ length: 9 }, (_, i) => <Path key={i} d={`M${30 + i * 16} ${86 - i * 6} L${44 + i * 16} ${50 - i * 3}`} stroke="#A5D6A7" strokeWidth="1.4" opacity="0.7" />)}
      </Svg>
    </Animated.View>
  );
}

/** Marigold garland strip for the top edge of pages. */
export function Garland({ height = 22, tint = '#FF9800' }: { height?: number; tint?: string }) {
  const { width } = useWindowDimensions();
  const n = Math.ceil(width / 18);
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }}>
      <Path d={`M0 4 Q${width / 2} ${height} ${width} 4`} stroke="#2E7D32" strokeWidth="2" fill="none" />
      {Array.from({ length: n }, (_, i) => { const x = (i + 0.5) * 18, y = 4 + Math.sin((x / width) * Math.PI) * (height - 8) * 0.9; return <G key={i}><Circle cx={x} cy={y + 4} r="6.5" fill={i % 3 === 0 ? '#FFC107' : tint} /><Circle cx={x} cy={y + 4} r="2.4" fill="#BF360C" opacity="0.6" /></G>; })}
    </Svg>
  );
}

/** Kolam dot-and-curve corner decoration. */
export function Kolam({ size = 90, color = C.gold, opacity = 0.35 }: { size?: number; color?: string; opacity?: number }) {
  const dots = [[10, 10], [30, 10], [50, 10], [20, 25], [40, 25], [10, 40], [30, 40], [50, 40]];
  return (
    <Svg width={size} height={size} viewBox="0 0 70 60" opacity={opacity}>
      {dots.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r="2" fill={color} />)}
      <Path d="M10 10 Q20 25 30 10 Q40 25 50 10 Q40 40 30 40 Q20 40 10 10 Z" stroke={color} strokeWidth="1.2" fill="none" />
      <Path d="M20 25 Q30 5 40 25 Q30 45 20 25 Z" stroke={color} strokeWidth="1.2" fill="none" />
    </Svg>
  );
}

/** Moving gold sheen laid over a button / title. */
export function Shimmer({ radius = 14 }: { radius?: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withRepeat(withDelay(800, withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) })), -1); }, []);
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(t.value, [0, 1], [-220, 320]) }, { skewX: '-20deg' }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: 70 }, s]}>
        <LinearGradient colors={['transparent', 'rgba(255,255,255,0.45)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}

/** Skeleton loader with gold shimmer. */
export function Skeleton({ h = 90, r = 18, style }: { h?: number; r?: number; style?: object }) {
  const t = useSharedValue(0.4);
  useEffect(() => { t.value = withRepeat(withTiming(1, { duration: 900 }), -1, true); }, []);
  const s = useAnimatedStyle(() => ({ opacity: t.value }));
  return <Animated.View style={[{ height: h, borderRadius: r, backgroundColor: C.sandal }, s, style]} />;
}
