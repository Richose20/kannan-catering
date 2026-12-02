import { useEffect, useRef, useState } from 'react';
import { View, Text, useWindowDimensions, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay, withRepeat, withSequence, withSpring, Easing, interpolate } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Stop, Circle } from 'react-native-svg';
import { FlowerFall } from '../src/components/FlowerFall';
import { SlideToEnter } from '../src/components/SlideToEnter';
import { Sparkle } from '../src/components/Blooms';
import { IMG } from '../src/assets';
import { logoSource, LOGO_RATIO } from '../src/components/Logo';
import { useAuth } from '../src/store/auth';
import { F } from '../src/theme';

/* Splash: real flower garland drops in from the top, a lamp + lotus rise from the bottom, and behind the (original, untouched) logo
   the real veg thali and non-veg biryani photos slide in side by side, slowly zooming, with steam, a rotating gold ring and a light sweep. */
let gid = 0;
function Glow({ size, stops }: { size: number; stops: [number, string, number][] }) {
  const id = useRef(`g${++gid}`).current;
  return <Svg width={size} height={size} viewBox="0 0 100 100"><Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%">{stops.map(([o, c, a], i) => <Stop key={i} offset={o} stopColor={c} stopOpacity={a} />)}</RadialGradient></Defs><Circle cx="50" cy="50" r="50" fill={`url(#${id})`} /></Svg>;
}
const T0 = 0;
const MIN_MS = 4800;
const PETALS = ['#F8BBD0', '#FFFFFF', '#FFE0EC', '#FFF3E0', '#F48FB1'];
const GAR = 620 / 480, LOT = 620 / 570;

/** Indian food-mark: green square (veg) / red square (non-veg) with a dot. */
function Mark({ veg }: { veg: boolean }) {
  const c = veg ? '#1E8E3E' : '#C62828';
  return <View style={{ width: 16, height: 16, borderWidth: 1.6, borderColor: c, borderRadius: 3, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} /></View>;
}

export default function Splash() {
  const router = useRouter(); const { ready, user } = useAuth(); const { width: W, height: H } = useWindowDimensions();
  const started = useRef(Date.now()).current;
  const D = Math.min(W * 0.54, H * 0.28), cy = H * 0.385, logoW = Math.min(W * 0.52, H * 0.26), logoH = logoW / LOGO_RATIO;
  const gH = W * (1 / GAR), lH = Math.min(W * (1 / LOT), H * 0.36);
  const lotW = lH * LOT, lotX = (W - lotW) / 2;
  const vegX = W / 2 - D * 0.38, nvX = W / 2 + D * 0.38;
  const gar = useSharedValue(0), lot = useSharedValue(0), pair = useSharedValue(0), logo = useSharedValue(0), bar = useSharedValue(0), out = useSharedValue(0);
  const sway = useSharedValue(0), zoom = useSharedValue(0), spin = useSharedValue(0), flick = useSharedValue(0), sweep = useSharedValue(0), steam = useSharedValue(0), halo = useSharedValue(0);
  useEffect(() => {
    gar.value = withDelay(T0, withSpring(1, { damping: 11, stiffness: 55, mass: 1.1 }));
    lot.value = withDelay(T0 + 350, withSpring(1, { damping: 13, stiffness: 60 }));
    pair.value = withDelay(T0 + 500, withSpring(1, { damping: 12, stiffness: 70, mass: 0.9 }));
    logo.value = withDelay(T0 + 1100, withSpring(1, { damping: 8, stiffness: 120, mass: 0.8 }));
    bar.value = withDelay(T0 + 300, withTiming(1, { duration: MIN_MS - T0 - 700, easing: Easing.inOut(Easing.cubic) }));
    sway.value = withRepeat(withSequence(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 2600, easing: Easing.inOut(Easing.sin) })), -1, true);
    zoom.value = withRepeat(withSequence(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 4200, easing: Easing.inOut(Easing.quad) })), -1);
    spin.value = withRepeat(withTiming(1, { duration: 16000, easing: Easing.linear }), -1);
    flick.value = withRepeat(withSequence(withTiming(1, { duration: 430, easing: Easing.inOut(Easing.sin) }), withTiming(0.25, { duration: 360, easing: Easing.inOut(Easing.sin) }), withTiming(0.8, { duration: 300 }), withTiming(0, { duration: 380 })), -1);
    sweep.value = withDelay(T0 + 1900, withRepeat(withSequence(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 1700 }), withTiming(0, { duration: 0 })), -1));
    steam.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1);
    halo.value = withRepeat(withSequence(withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.sin) })), -1);
  }, []);
  const [entered, setEntered] = useState(false), [armed, setArmed] = useState(false);
  useEffect(() => { const t = setTimeout(() => setArmed(true), 2600); return () => clearTimeout(t); }, []);
  // Keep the intro visible before entering, even when reduced motion disables animations.
  useEffect(() => { const t = setTimeout(() => setEntered(true), 6000); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!ready || !entered) return;
    let navigation: ReturnType<typeof setTimeout> | undefined;
    const transition = setTimeout(() => {
      out.value = withTiming(1, { duration: 650, easing: Easing.in(Easing.cubic) });
      navigation = setTimeout(() => {
        router.replace(user && user.role !== 'customer' ? '/(staff)' : '/(tabs)');
      }, 650);
    }, Math.max(0, MIN_MS - (Date.now() - started)));
    return () => { clearTimeout(transition); if (navigation) clearTimeout(navigation); };
  }, [ready, entered, user?.role, router, started, out]);

  const stage = useAnimatedStyle(() => ({ opacity: 1 - out.value, transform: [{ scale: 1 + out.value * 0.25 }] }));
  const garFront = useAnimatedStyle(() => ({ opacity: Math.min(1, gar.value * 2), transform: [{ translateY: (1 - gar.value) * -gH }, { rotate: `${sway.value * 1.3}deg` }], transformOrigin: '50% 0%' }));
  const garBack = useAnimatedStyle(() => ({ opacity: Math.min(0.6, gar.value), transform: [{ translateY: (1 - gar.value) * -gH * 0.8 }, { scaleX: -1.1 }, { rotate: `${sway.value * -1.8}deg` }], transformOrigin: '50% 0%' }));
  const lotSt = useAnimatedStyle(() => ({ opacity: Math.min(1, lot.value * 2), transform: [{ translateY: (1 - lot.value) * lH * 0.6 }, { scale: 0.92 + lot.value * 0.08 }] }));
  const vegSt = useAnimatedStyle(() => ({ opacity: Math.min(1, pair.value * 2), transform: [{ translateX: (1 - pair.value) * -W * 0.7 }, { translateY: sway.value * 3 }, { rotate: `${(1 - pair.value) * -40}deg` }, { scale: 0.5 + pair.value * 0.5 }] }));
  const nvSt = useAnimatedStyle(() => ({ opacity: Math.min(1, pair.value * 2), transform: [{ translateX: (1 - pair.value) * W * 0.7 }, { translateY: sway.value * -3 }, { rotate: `${(1 - pair.value) * 40}deg` }, { scale: 0.5 + pair.value * 0.5 }] }));
  const kb = useAnimatedStyle(() => ({ transform: [{ scale: 1.04 + zoom.value * 0.12 }] }));
  const kb2 = useAnimatedStyle(() => ({ transform: [{ scale: 1.16 - zoom.value * 0.12 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: Math.min(1, pair.value), transform: [{ rotate: `${spin.value * 360}deg` }, { scale: 0.8 + pair.value * 0.2 }] }));
  const logoSt = useAnimatedStyle(() => ({ opacity: Math.min(1, logo.value * 2), transform: [{ scale: 0.25 + logo.value * 0.75 + halo.value * 0.015 }, { rotate: `${(1 - logo.value) * -8}deg` }] }));
  const haloSt = useAnimatedStyle(() => ({ opacity: logo.value * (0.35 + halo.value * 0.4), transform: [{ scale: 0.95 + halo.value * 0.1 }] }));
  const sweepSt = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(sweep.value, [0, 1], [-logoW * 0.7, logoW * 0.7]) }, { rotate: '16deg' }] }));
  const flame = useAnimatedStyle(() => ({ opacity: (0.4 + flick.value * 0.6) * Math.max(0, lot.value * 2 - 1), transform: [{ scale: 0.85 + flick.value * 0.3 }] }));
  const flameIn = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - lot.value) * lH * 0.6 }] }));
  const fill = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));
  const badges = useAnimatedStyle(() => ({ opacity: Math.max(0, pair.value * 2 - 1), transform: [{ translateY: (1 - pair.value) * 14 }] }));
  const wisp = (k: number) => useAnimatedStyle(() => { const t = (steam.value + k / 3) % 1; return { opacity: interpolate(t, [0, 0.25, 1], [0, 0.65, 0]), transform: [{ translateY: -t * D * 0.5 }, { translateX: Math.sin(t * 6 + k) * 8 }, { scale: 0.6 + t * 0.9 }] }; });
  const w0 = wisp(0), w1 = wisp(1), w2 = wisp(2);
  const ringD = logoW * 1.18, lampY = H - lH + lH * (130 / 570), lampL = lotX + lotW * (458 / 620), lampR = lotX + lotW * (588 / 620);
  const tagW = Math.max(150, Math.min(W * 0.7, 270, lampL - 34));
  return (
    <View testID="welcome-splash" style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <Animated.View style={[StyleSheet.absoluteFill, stage]}>
        <LinearGradient colors={['#FFFFFF', '#FFFEFB', '#FFFFFF']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />

        {/* real jasmine + lotus-bud garlands (two layers for depth) */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: -W * 0.05, width: W * 1.1, height: gH * 1.1 }, garBack]}><Image source={IMG.splashGarland} contentFit="cover" style={{ flex: 1 }} /></Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, width: W, height: gH }, garFront]}><Image source={IMG.splashGarland} contentFit="cover" style={{ flex: 1 }} /></Animated.View>

        {/* real veg + non-veg photographs behind the logo */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: vegX - D / 2, top: cy - D / 2, width: D, height: D, borderRadius: D / 2, overflow: 'hidden', borderWidth: 4, borderColor: '#D4A62A', backgroundColor: '#1B5E20', shadowColor: '#6a4a00', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 }, vegSt]}>
          <Animated.View style={[StyleSheet.absoluteFill, kb]}><Image source={IMG.heroThali} contentFit="cover" style={StyleSheet.absoluteFill} /></Animated.View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: nvX - D / 2, top: cy - D / 2, width: D, height: D, borderRadius: D / 2, overflow: 'hidden', borderWidth: 4, borderColor: '#D4A62A', backgroundColor: '#7f1d1d', shadowColor: '#6a4a00', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 }, nvSt]}>
          <Animated.View style={[StyleSheet.absoluteFill, kb2]}><Image source={IMG.biryani} contentFit="cover" style={StyleSheet.absoluteFill} /></Animated.View>
        </Animated.View>
        {[w0, w1, w2].map((s, i) => <Animated.View key={i} pointerEvents="none" style={[{ position: 'absolute', left: nvX + D * 0.05 + i * D * 0.1 - 22, top: cy - D * 0.2, width: 44, height: 44 }, s]}><Glow size={44} stops={[[0, '#FFFFFF', 0.9], [0.6, '#FFFFFF', 0.25], [1, '#FFFFFF', 0]]} /></Animated.View>)}

        {/* real lamp + lotus + jasmine on banana leaf */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: 0, left: lotX, width: lotW, height: lH }, lotSt]}><Image source={IMG.splashLotus} contentFit="cover" style={{ flex: 1 }} />
          <LinearGradient pointerEvents="none" colors={['#FFFFFF', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: lotW * 0.1 }} />
          <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0)', '#FFFFFF']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: lotW * 0.1 }} />
          <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0)', '#FFFFFF']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: lH * 0.08 }} />
        </Animated.View>
        {[lampL, lampR].map((x, i) => <Animated.View key={i} pointerEvents="none" style={[{ position: 'absolute', left: x - 22, top: lampY - 26, width: 44, height: 44 }, flame, flameIn]}><Glow size={44} stops={[[0, '#FFF0B0', 0.95], [0.3, '#FFC04A', 0.5], [1, '#FF9A20', 0]]} /></Animated.View>)}
        {/* 3D food models: launched from behind the logo, then drifting down; behind the labels, logo, tagline and slider so branding is never covered */}

        {/* veg / non-veg labels */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: vegX - 48, top: cy + D / 2 + 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: '#cfe6d2', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 }, badges]}><Mark veg /><Text style={{ fontFamily: F.bodyBold, fontSize: 11, color: '#1E6B2E', letterSpacing: 0.6 }}>PURE VEG</Text></Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: nvX - 40, top: cy + D / 2 + 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: '#f0cccc', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 }, badges]}><Mark veg={false} /><Text style={{ fontFamily: F.bodyBold, fontSize: 11, color: '#A31F1F', letterSpacing: 0.6 }}>NON-VEG</Text></Animated.View>

        {/* rotating gold ring + breathing glow behind the logo */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: W / 2 - ringD * 0.95, top: cy - ringD * 0.95, width: ringD * 1.9, height: ringD * 1.9 }, haloSt]}><Glow size={ringD * 1.9} stops={[[0, '#FFD36B', 0.55], [0.5, '#FFC04A', 0.18], [1, '#FFC04A', 0]]} /></Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: W / 2 - ringD / 2, top: cy - ringD / 2, width: ringD, height: ringD }, ring]}>
          <Svg width={ringD} height={ringD} viewBox="0 0 100 100"><Circle cx="50" cy="50" r="48" fill="none" stroke="#C99A1F" strokeWidth="1.1" strokeDasharray="0.1 3.1" strokeLinecap="round" /><Circle cx="50" cy="50" r="46" fill="none" stroke="#E8C26B" strokeWidth="0.5" strokeDasharray="10 6" opacity={0.8} /></Svg>
        </Animated.View>

        {/* the real uploaded logo, never redrawn */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: W / 2 - logoW / 2, top: cy - logoH / 2, width: logoW, height: logoH }, logoSt]}>
          <Image source={logoSource} contentFit="contain" style={{ width: '100%', height: '100%' }} />
          <View style={{ ...StyleSheet.absoluteFillObject, borderRadius: logoW / 2, overflow: 'hidden' }}>
            <Animated.View style={[{ position: 'absolute', top: -logoH * 0.3, bottom: -logoH * 0.3, left: logoW / 2 - 28, width: 56 }, sweepSt]}><LinearGradient colors={['transparent', 'rgba(255,250,230,0.5)', 'transparent']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} /></Animated.View>
          </View>
        </Animated.View>

        {/* tagline + progress (kept left of the lamp) */}
        <Animated.View style={[{ position: 'absolute', left: Math.max(14, (lampL - 12 - tagW) / 2), width: tagW, top: cy + D / 2 + 56 }, badges]}>
          <Text style={{ fontFamily: F.serif, fontStyle: 'italic', fontSize: Math.min(22, W * 0.056), lineHeight: Math.min(30, W * 0.074), color: '#6B1A1A', textAlign: 'center' }}>Wedding feasts, crafted with tradition</Text>
          <View style={{ marginTop: 16 }}><SlideToEnter width={tagW} show={armed} onDone={() => setEntered(true)} /></View>
        </Animated.View>

      </Animated.View>

      <FlowerFall count={20} />
      {([[0.18, 0.3, 14, 1500], [0.84, 0.32, 12, 2000], [0.12, 0.58, 10, 2400], [0.9, 0.52, 12, 1800], [0.5, 0.27, 10, 2700], [0.3, 0.7, 12, 2100]] as const).map(([x, y, s, d], i) => <Sparkle key={i} x={x * W} y={y * H} size={s} delay={d} />)}
    </View>
  );
}
