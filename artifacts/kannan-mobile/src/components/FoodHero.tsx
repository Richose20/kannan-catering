import { useEffect, useState } from 'react';
import { View, Text, Image as RNImage } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { SharedValue, useSharedValue, useAnimatedStyle, withRepeat, withTiming, withDelay, Easing } from 'react-native-reanimated';
import { IMG } from '../assets';

/** A curl of real-looking smoke (soft filament texture) that rises, drifts, widens and fades. */
function Smoke({ src, left, w, delay, dur, drift }: { src: any; left: string; w: number; delay: number; dur: number; drift: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withRepeat(withTiming(1, { duration: dur, easing: Easing.linear }), -1, false)); }, []);
  const st = useAnimatedStyle(() => ({
    opacity: p.value < 0.18 ? p.value / 0.18 : Math.max(0, 1 - (p.value - 0.18) / 0.82) * 0.7 * 1.0,
    transform: [{ translateY: 90 - p.value * 150 }, { translateX: Math.sin(p.value * 5 + drift) * 16 + p.value * drift * 14 }, { scale: 0.85 + p.value * 0.7 }],
  }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -10, left: left as any, width: w, height: w * 2.4 }, st]}><RNImage source={src} style={{ width: '100%', height: '100%' }} resizeMode="stretch" /></Animated.View>;
}

const PUFFS = [
  [IMG.smoke[0], '6%', 130, 0, 5200, 1], [IMG.smoke[1], '30%', 150, 1700, 6000, -1], [IMG.smoke[2], '54%', 140, 900, 5600, 1.3], [IMG.smoke[0], '76%', 130, 2600, 6400, -1.2],
] as const;

function Slide({ i, n, pos, w, src }: { i: number; n: number; pos: SharedValue<number>; w: number; src: any }) {
  const st = useAnimatedStyle(() => {
    let d = (((i - pos.value) % n) + n) % n; if (d > n / 2) d -= n;
    return { transform: [{ translateX: d * w }, { scale: 1 - Math.min(Math.abs(d), 1) * 0.06 }], opacity: 1 - Math.min(Math.abs(d), 1) * 0.25 };
  });
  const par = useAnimatedStyle(() => {
    let d = (((i - pos.value) % n) + n) % n; if (d > n / 2) d -= n;
    return { transform: [{ translateX: -d * w * 0.18 }] };   // parallax: photo glides slower than the card
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w, overflow: 'hidden' }, st]}>
      <Animated.View style={[{ position: 'absolute', left: -w * 0.1, right: -w * 0.1, top: 0, bottom: 0 }, par]}>
        <Image source={src} style={{ width: '100%', height: '100%' }} contentFit="cover" priority="high" />
      </Animated.View>
    </Animated.View>
  );
}

const V_LABELS = ['Meals, curries & tiffin', 'Tiffin platter', 'Podi idli', 'Medu vada', 'Curd rice', 'Poori masala'];
const NV_LABELS = ['Chicken biryani & non-veg meals', 'Chicken fry', 'Fish fry', 'Crab masala', 'Chicken 65'];

/** "Served hot" banner shown on the Menu tab once Veg or Non-Veg is chosen. Non-veg is an auto-sliding carousel. */
export function FoodHero({ type }: { type: 'veg' | 'non_veg' }) {
  const veg = type === 'veg';
  const slides = veg ? [IMG.vegHero, ...IMG.vSlides] : [IMG.nonVegHero, ...IMG.nvSlides];
  const n = slides.length;
  const [w, setW] = useState(340); const [idx, setIdx] = useState(0);
  const pos = useSharedValue(0);
  useEffect(() => {
    if (n < 2) return;
    let k = 0;
    const t = setInterval(() => { k += 1; pos.value = withTiming(k, { duration: 800, easing: Easing.bezier(0.32, 0.72, 0, 1) }); setIdx(k % n); }, 3800);   // iOS-style ease-out
    return () => clearInterval(t);
  }, [n]);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 210, borderRadius: 22, overflow: 'hidden', marginBottom: 14, backgroundColor: veg ? '#0E3B21' : '#4A0D0D' }}>
      {slides.map((s, i) => <Slide key={i} i={i} n={n} pos={pos} w={w} src={s} />)}
      {PUFFS.map((s, i) => <Smoke key={i} src={s[0]} left={s[1]} w={s[2]} delay={s[3]} dur={s[4]} drift={s[5]} />)}
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', veg ? 'rgba(8,40,22,0.88)' : 'rgba(60,8,8,0.9)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 100 }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 14, bottom: 12, right: 14 }}>
        <Text style={{ color: '#FFE9A8', fontSize: 11, letterSpacing: 1.6, fontWeight: '700' }}>{veg ? 'PURE VEG · SERVED HOT' : 'NON-VEG · FRESH OFF THE FIRE'}</Text>
        <Text style={{ color: '#FFF8E1', fontSize: 19, fontWeight: '700', marginTop: 2 }}>{(veg ? V_LABELS : NV_LABELS)[idx]}</Text>
      </View>
      {n > 1 && <View pointerEvents="none" style={{ position: 'absolute', right: 14, bottom: 16, flexDirection: 'row', gap: 5 }}>
        {slides.map((_, i) => <View key={i} style={{ width: i === idx ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === idx ? '#FFE9A8' : 'rgba(255,255,255,0.5)' }} />)}
      </View>}
    </View>
  );
}
