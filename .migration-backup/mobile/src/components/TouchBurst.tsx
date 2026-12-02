import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Platform, AccessibilityInfo } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, Easing, runOnJS } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Stop, Circle, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

/* Global Touch Burst system.
   Wrap the app once: every touch (any finger, any screen) blooms a refined burst of golden particles and a soft ripple at the exact point.
   - Passive: it only listens (onTouchStart + a non-claiming responder-capture for mouse), the overlay has pointerEvents="none",
     so buttons, scrolling, navigation and gestures are never blocked.
   - GPU-friendly: only transform + opacity are animated, on the UI thread, one shared clock per burst, max 6 live bursts.
   - Reduced motion: falls back to a still, faint glow that only fades (no travel, no particles). */

const GOLDS = ['#FFF1C1', '#F6D77A', '#E7B94A', '#C99A1F', '#FFE9A8', '#B8860B'];
const MAX_LIVE = 6;
let uid = 0;
const rnd = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };

function Particle({ k, seed, clock }: { k: number; seed: number; clock: { value: number } }) {
  const r = (n: number) => rnd(seed * 31 + k * 7 + n);
  const ang = (k / 1) * 2.399963 + r(1) * 0.9;                 // golden-angle spread, jittered → organic radial scatter
  const reach = 30 + r(2) * 46;                               // px the particle travels
  const life = 600 + r(3) * 300;                              // 600–900 ms
  const size = 2.6 + r(4) * 4.2;
  const spin = (r(5) > 0.5 ? 1 : -1) * (120 + r(6) * 260);
  const star = r(7) > 0.62;                                   // some particles are tiny 4-point glints
  const col = GOLDS[Math.floor(r(8) * GOLDS.length)];
  const lag = r(9) * 60;                                      // tiny stagger so it feels organic, not simultaneous
  const st = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (clock.value - lag) / life));
    const travel = 1 - Math.pow(1 - t, 3.2);                  // natural deceleration (ease-out)
    const drop = 14 * t * t;                                  // faint gravity as it slows
    const pop = t < 0.18 ? t / 0.18 : 1;                      // quick scale-in
    const settle = 1 + 0.25 * Math.sin(Math.min(1, t * 4) * Math.PI); // slight spring overshoot on the pop
    return {
      opacity: t <= 0 ? 0 : t < 0.12 ? t / 0.12 : Math.pow(1 - (t - 0.12) / 0.88, 1.4),
      transform: [{ translateX: Math.cos(ang) * reach * travel }, { translateY: Math.sin(ang) * reach * travel + drop }, { rotate: `${spin * t}deg` }, { scale: pop * settle * (1 - 0.55 * t) }],
    };
  });
  const sz = star ? size * 2.3 : size;
  return (
    <Animated.View style={[{ position: 'absolute', left: -sz / 2, top: -sz / 2, width: sz, height: sz }, st]}>
      {star
        ? <Svg width={sz} height={sz} viewBox="0 0 20 20"><Path d="M10 0 C10.9 7 13 9.1 20 10 C13 10.9 10.9 13 10 20 C9.1 13 7 10.9 0 10 C7 9.1 9.1 7 10 0 Z" fill={col} /></Svg>
        : <View style={{ flex: 1, borderRadius: sz, backgroundColor: col, ...(Platform.OS === 'android' ? null : { shadowColor: '#E7B94A', shadowOpacity: 0.9, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } }) }} />}
    </Animated.View>
  );
}

function Burst({ x, y, still, onDone }: { x: number; y: number; still: boolean; onDone: () => void }) {
  const clock = useSharedValue(0), ring = useSharedValue(0), glow = useSharedValue(0);
  const seed = useRef(++uid).current;
  const count = useRef(8 + Math.floor(rnd(seed) * 8)).current;        // 8–15 particles
  useEffect(() => {
    if (still) { glow.value = withTiming(1, { duration: 140 }, () => { glow.value = withTiming(0, { duration: 420 }, (f) => { if (f) runOnJS(onDone)(); }); }); return; }
    clock.value = withTiming(900, { duration: 900, easing: Easing.linear });
    ring.value = withSpring(1, { damping: 16, stiffness: 120, mass: 0.9 });            // spring-driven ripple growth
    glow.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }, (f) => { if (f) runOnJS(onDone)(); });
  }, []);
  const ringSt = useAnimatedStyle(() => ({ opacity: Math.max(0, 0.6 * (1 - glow.value)), transform: [{ scale: 0.15 + ring.value * 1.05 }] }));
  const glowSt = useAnimatedStyle(() => ({ opacity: still ? Math.sin(glow.value * Math.PI) * 0.5 : Math.max(0, 0.75 * (1 - glow.value * 1.6)), transform: [{ scale: still ? 1 : 0.5 + glow.value * 0.9 }] }));
  const D = 92;
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: 0, height: 0 }}>
      <Animated.View style={[{ position: 'absolute', left: -D / 2, top: -D / 2, width: D, height: D }, glowSt]}>
        <Svg width={D} height={D} viewBox="0 0 100 100"><Defs><RadialGradient id="tbg" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFBEA" stopOpacity={0.95} /><Stop offset="0.35" stopColor="#FFE9A8" stopOpacity={0.5} /><Stop offset="1" stopColor="#F3CF6B" stopOpacity={0} /></RadialGradient></Defs><Circle cx="50" cy="50" r="50" fill="url(#tbg)" /></Svg>
      </Animated.View>
      {still ? null : <Animated.View style={[{ position: 'absolute', left: -32, top: -32, width: 64, height: 64, borderRadius: 32, borderWidth: 1.2, borderColor: '#D9AE3E' }, ringSt]} />}
      {still ? null : Array.from({ length: count }, (_, k) => <Particle key={k} k={k} seed={seed} clock={clock} />)}
    </View>
  );
}

export function TouchBurstProvider({ children }: { children: ReactNode }) {
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [still, setStill] = useState(false);
  const origin = useRef({ x: 0, y: 0 }), root = useRef<View>(null);
  const lastHaptic = useRef(0), lastAt = useRef({ t: 0, x: -99, y: -99 });
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub?.remove?.();
  }, []);
  const measure = useCallback(() => { (root.current as any)?.measureInWindow?.((x: number, y: number) => { origin.current = { x: x || 0, y: y || 0 }; }); }, []);
  const spawn = useCallback((px: number, py: number) => {
    const now = Date.now(), l = lastAt.current;
    if (now - l.t < 60 && Math.abs(px - l.x) < 6 && Math.abs(py - l.y) < 6) return;   // same touch reported twice (touch + responder)
    lastAt.current = { t: now, x: px, y: py };
    if (Platform.OS !== 'web' && now - lastHaptic.current > 70) { lastHaptic.current = now; Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }
    setBursts((a) => [...a.slice(-(MAX_LIVE - 1)), { id: ++uid, x: px - origin.current.x, y: py - origin.current.y }]);
  }, []);
  // every finger: native + touch screens (changedTouches carries each new finger)
  const onTouchStart = (e: any) => { const ts = e.nativeEvent?.changedTouches; if (ts?.length) for (const t of ts) spawn(t.pageX ?? t.locationX, t.pageY ?? t.locationY); };
  // mouse (web preview/desktop): never claims the gesture
  const capture = (e: any) => { if (Platform.OS === 'web') { const n = e.nativeEvent; if (n.pageX != null && !(n.touches && n.touches.length)) spawn(n.pageX, n.pageY); } return false; };
  return (
    <View ref={root} collapsable={false} onLayout={measure} style={{ flex: 1 }} onTouchStart={onTouchStart} onStartShouldSetResponderCapture={capture}>
      {children}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]}>
        {bursts.map((b) => <Burst key={b.id} x={b.x} y={b.y} still={still} onDone={() => setBursts((a) => a.filter((q) => q.id !== b.id))} />)}
      </View>
    </View>
  );
}
