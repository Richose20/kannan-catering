import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, Pressable } from 'react-native';
import Animated, { useSharedValue, useAnimatedScrollHandler, useAnimatedStyle, interpolate, Extrapolation, withSpring, type SharedValue } from 'react-native-reanimated';

/** iOS-style morphing page dots: the active dot stretches into a pill as you scroll. */
export function PagerDots({ x, count, step, dark = false }: { x: SharedValue<number>; count: number; step: number; dark?: boolean }) {
  return <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>{Array.from({ length: count }, (_, i) => <PagerDot key={i} i={i} x={x} step={step} dark={dark} />)}</View>;
}
function PagerDot({ i, x, step, dark }: { i: number; x: SharedValue<number>; step: number; dark: boolean }) {
  const s = useAnimatedStyle(() => { const p = x.value / step; return { width: interpolate(p, [i - 1, i, i + 1], [8, 24, 8], Extrapolation.CLAMP), opacity: interpolate(p, [i - 1, i, i + 1], [0.45, 1, 0.45], Extrapolation.CLAMP) }; });
  return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: dark ? '#145A32' : '#fff' }, s]} />;
}

/** 3D cover-flow carousel: neighbours tilt away in perspective, scale down and fade; the content parallaxes inside each card. */
export function CoverCarousel<T>({ data, cardW, cardH, gap = 12, sidePad, render, autoplay = 4600, dots = true, dotsDark = false }: {
  data: T[]; cardW: number; cardH: number; gap?: number; sidePad: number; render: (item: T, i: number, parallax: SharedValue<number>) => ReactNode; autoplay?: number; dots?: boolean; dotsDark?: boolean;
}) {
  const step = cardW + gap; const x = useSharedValue(0); const ref = useRef<Animated.ScrollView>(null); const idx = useRef(0); const hold = useRef(false);
  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  useEffect(() => {
    if (!autoplay || data.length < 2) return;
    const t = setInterval(() => { if (hold.current) return; idx.current = (idx.current + 1) % data.length; ref.current?.scrollTo({ x: idx.current * step, animated: true }); }, autoplay);
    return () => clearInterval(t);
  }, [autoplay, step, data.length]);
  return (
    <View>
      <Animated.ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" disableIntervalMomentum scrollEventThrottle={16} onScroll={onScroll}
        onScrollBeginDrag={() => (hold.current = true)} onScrollEndDrag={() => setTimeout(() => (hold.current = false), 3500)}
        onMomentumScrollEnd={(e) => (idx.current = Math.round(e.nativeEvent.contentOffset.x / step))}
        contentContainerStyle={{ paddingHorizontal: sidePad, paddingVertical: 10, gap }} style={{ overflow: 'visible' }}>
        {data.map((d, i) => <CoverItem key={i} i={i} x={x} step={step} w={cardW} h={cardH}>{render(d, i, x)}</CoverItem>)}
      </Animated.ScrollView>
      {dots && data.length > 1 && <View style={{ marginTop: 6 }}><PagerDots x={x} count={data.length} step={step} dark={dotsDark} /></View>}
    </View>);
}
function CoverItem({ i, x, step, w, h, children }: { i: number; x: SharedValue<number>; step: number; w: number; h: number; children: ReactNode }) {
  const s = useAnimatedStyle(() => {
    const p = x.value / step - i;
    return { opacity: interpolate(p, [-1, 0, 1], [0.55, 1, 0.55], Extrapolation.CLAMP),
      transform: [{ perspective: 900 }, { translateX: interpolate(p, [-1, 0, 1], [14, 0, -14], Extrapolation.CLAMP) }, { rotateY: `${interpolate(p, [-1, 0, 1], [26, 0, -26], Extrapolation.CLAMP)}deg` }, { scale: interpolate(p, [-1, 0, 1], [0.86, 1, 0.86], Extrapolation.CLAMP) }] };
  });
  return <Animated.View style={[{ width: w, height: h, borderRadius: 24, overflow: 'hidden' }, s]}>{children}</Animated.View>;
}
/** Image that slides slightly against the scroll, for parallax depth inside a CoverItem. */
export function ParallaxImage({ i, x, step, w, children }: { i: number; x: SharedValue<number>; step: number; w: number; children: ReactNode }) {
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(x.value / step - i, [-1, 0, 1], [-w * 0.18, 0, w * 0.18], Extrapolation.CLAMP) }, { scale: 1.22 }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }, s]}>{children}</Animated.View>;
}

/** Horizontal strip whose items grow as they reach the left edge and ease out on the right (iOS Photos-style depth). */
export function DepthRow<T>({ data, itemW, gap = 10, pad = 14, render }: { data: T[]; itemW: number; gap?: number; pad?: number; render: (item: T, i: number) => ReactNode }) {
  const x = useSharedValue(0); const step = itemW + gap;
  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  return (
    <Animated.ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" scrollEventThrottle={16} onScroll={onScroll} contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: 8, gap }}>
      {data.map((d, i) => <DepthItem key={i} i={i} x={x} step={step}>{render(d, i)}</DepthItem>)}
    </Animated.ScrollView>);
}
function DepthItem({ i, x, step, children }: { i: number; x: SharedValue<number>; step: number; children: ReactNode }) {
  const s = useAnimatedStyle(() => { const p = x.value / step - i; return { opacity: interpolate(p, [-1.2, 0, 3], [0.4, 1, 0.82], Extrapolation.CLAMP), transform: [{ scale: interpolate(p, [-1, 0, 3], [0.9, 1, 0.97], Extrapolation.CLAMP) }, { translateY: interpolate(p, [-1, 0, 1], [6, 0, 0], Extrapolation.CLAMP) }] }; });
  return <Animated.View style={s}>{children}</Animated.View>;
}

/** Spring press feedback for any card. */
export function Press({ onPress, children, style, to = 0.96 }: { onPress?: () => void; children: ReactNode; style?: object; to?: number }) {
  const s = useSharedValue(1); const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={[style, a]}><Pressable onPress={onPress} onPressIn={() => (s.value = withSpring(to, { damping: 14, stiffness: 300 }))} onPressOut={() => (s.value = withSpring(1, { damping: 10, stiffness: 220 }))}>{children}</Pressable></Animated.View>;
}
