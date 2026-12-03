import { useEffect, useRef } from 'react';
import { View, Text, PanResponder } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withRepeat, withSequence, withDelay, Easing, interpolate, runOnJS } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { F } from '../theme';

/** "Slide to enter" — drag the gold knob across; release early and it springs back. A tap on the knob nudges it as a hint. */
export function SlideToEnter({ width, onDone, show }: { width: number; onDone: () => void; show: boolean }) {
  const K = 46, PAD = 4, max = width - K - PAD * 2;
  const x = useSharedValue(0), appear = useSharedValue(0), hint = useSharedValue(0), done = useRef(false);
  useEffect(() => {
    if (!show) return;
    appear.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) });
    hint.value = withDelay(900, withRepeat(withSequence(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 700, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1200 })), -1));
  }, [show]);
  const finish = () => { if (done.current) return; done.current = true; onDone(); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { hint.value = 0; },
    onPanResponderMove: (_, g) => { x.value = Math.max(0, Math.min(max, g.dx)); },
    onPanResponderRelease: (_, g) => {
      if (g.dx > max * 0.72 || (g.vx > 0.9 && g.dx > max * 0.4)) { x.value = withTiming(max, { duration: 140 }, (f) => { if (f) runOnJS(finish)(); }); }
      else x.value = withSpring(0, { damping: 14, stiffness: 160 });
    },
  })).current;
  const wrap = useAnimatedStyle(() => ({ opacity: appear.value, transform: [{ translateY: (1 - appear.value) * 18 }] }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value + hint.value * 10 }, { scale: 1 + (x.value > 4 ? 0.06 : 0) }] }));
  const fillSt = useAnimatedStyle(() => ({ width: x.value + K + PAD }));
  const label = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, max * 0.5], [1, 0], 'clamp'), transform: [{ translateX: interpolate(x.value, [0, max], [0, 24], 'clamp') }] }));
  return (
    <Animated.View style={[{ width, height: K + PAD * 2, borderRadius: (K + PAD * 2) / 2, backgroundColor: '#FFF6DC', borderWidth: 1.2, borderColor: '#E3CB86', justifyContent: 'center', overflow: 'hidden', shadowColor: '#a37a14', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }, wrap]}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 30, backgroundColor: 'rgba(212,166,42,0.35)' }, fillSt]} />
      <Animated.Text style={[{ position: 'absolute', left: K + 18, right: 12, textAlign: 'center', fontFamily: F.bodyBold, fontSize: 12, letterSpacing: 1.6, color: '#7a5a14' }, label]}>SLIDE TO ENTER</Animated.Text>
      <Animated.View {...pan.panHandlers} style={[{ position: 'absolute', left: PAD, width: K, height: K, borderRadius: K / 2, overflow: 'hidden', shadowColor: '#6a4a00', shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 5, cursor: 'grab' as any }, knob]}>
        <LinearGradient colors={['#F7DE8E', '#D4A62A', '#B7861A']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M9 5l7 7-7 7" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
        </LinearGradient>
      </Animated.View>
    </Animated.View>
  );
}
