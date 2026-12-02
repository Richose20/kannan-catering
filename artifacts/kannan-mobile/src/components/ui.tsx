import { ReactNode } from 'react';
import { Pressable, Text, View, ActivityIndicator, StyleSheet, TextInput, TextInputProps, ViewStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, interpolateColor, FadeInDown, FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, shadow } from '../theme';
import { Shimmer } from './Motifs';
import { Logo } from './Logo';
import { KeyboardAwareScrollViewCompat } from './KeyboardAwareScrollViewCompat';

const AP = Animated.createAnimatedComponent(Pressable);
export function GoldButton({ title, onPress, loading, disabled, variant = 'gold', style, small }: { title: string; onPress: () => void; loading?: boolean; disabled?: boolean; variant?: 'gold' | 'green' | 'maroon' | 'ghost'; style?: ViewStyle; small?: boolean }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const colors = { gold: ['#F3D77A', C.metallicGold, '#A8821F'], green: ['#2E7D32', C.deepGreen, '#0B3D20'], maroon: ['#B3262F', C.maroon, '#5C0000'], ghost: ['transparent', 'transparent'] }[variant] as [string, string, ...string[]];
  const txt = variant === 'gold' ? '#3B2600' : variant === 'ghost' ? C.maroon : '#FFF8E1';
  return (
    <AP accessibilityRole="button" disabled={disabled || loading} onPress={onPress}
      onPressIn={() => (s.value = withSpring(0.96))} onPressOut={() => (s.value = withSpring(1))}
      style={[a, { borderRadius: 16, opacity: disabled ? 0.5 : 1 }, variant !== 'ghost' && shadow, style]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, paddingVertical: small ? 10 : 15, paddingHorizontal: 20, alignItems: 'center', borderWidth: variant === 'ghost' ? 1.5 : 1, borderColor: variant === 'ghost' ? C.maroon : C.gold }}>
        {loading ? <ActivityIndicator color={txt} /> : <Text style={{ fontFamily: F.bodyBold, fontSize: small ? 13 : 15, color: txt, letterSpacing: 0.3 }}>{title}</Text>}
      </LinearGradient>
      {variant === 'gold' && !disabled && <Shimmer radius={16} />}
    </AP>
  );
}

export function Field({ label, error, ...p }: TextInputProps & { label: string; error?: string }) {
  const f = useSharedValue(0);
  const box = useAnimatedStyle(() => ({ borderColor: error ? C.danger : interpolateColor(f.value, [0, 1], [C.line, '#C99A1F']), shadowOpacity: f.value * 0.28 }));
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontFamily: F.bodyMed, fontSize: 12, color: C.inkSoft, marginBottom: 5 }}>{label}</Text>
      <Animated.View style={[{ borderWidth: 1.4, borderRadius: 14, backgroundColor: '#FFFDF5', shadowColor: '#C99A1F', shadowRadius: 10, shadowOffset: { width: 0, height: 3 } }, box]}>
        <TextInput placeholderTextColor="#A8957B" {...p} onFocus={(e) => { f.value = withTiming(1, { duration: 220 }); p.onFocus?.(e); }} onBlur={(e) => { f.value = withTiming(0, { duration: 260 }); p.onBlur?.(e); }}
          style={[{ paddingHorizontal: 14, paddingVertical: 12, fontFamily: F.body, fontSize: 15, color: C.ink, borderRadius: 14, outlineStyle: 'none' as any }, p.multiline && { minHeight: 80, textAlignVertical: 'top' }, p.style]} />
      </Animated.View>
      {error ? <Text style={{ color: C.danger, fontFamily: F.body, fontSize: 11, marginTop: 4 }}>{error}</Text> : null}
    </View>
  );
}

export const Tamil = ({ children, size = 16, color = C.ink, bold, style, numberOfLines }: { children: ReactNode; size?: number; color?: string; bold?: boolean; style?: object; numberOfLines?: number }) =>
  <Text numberOfLines={numberOfLines} style={[{ fontFamily: bold ? F.tamilBold : F.tamil, fontSize: size, color, lineHeight: size * 1.55 }, style]}>{children}</Text>;

export const Card = ({ children, style, delay = 0 }: { children: ReactNode; style?: ViewStyle; delay?: number }) =>
  <Animated.View entering={FadeInDown.delay(delay).springify().damping(16)} style={[{ backgroundColor: '#FFFDF5', borderRadius: 22, borderWidth: 1, borderColor: C.line, padding: 16 }, shadow, style]}>{children}</Animated.View>;

export const VegMark = ({ type, size = 16 }: { type: 'veg' | 'non_veg'; size?: number }) => {
  const c = type === 'veg' ? C.green : C.deepRed;
  return <View style={{ width: size, height: size, borderWidth: 1.6, borderColor: c, borderRadius: 3, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: size * 0.48, height: size * 0.48, borderRadius: size, backgroundColor: c }} /></View>;
};

/** Page frame: warm cream ground, deep-green header with logo, serif title. */
export function Screen({ children, title, tint = C.deepGreen, back, right, scroll = true, logo = true, padBottom = 24 }: { children: ReactNode; title?: string; tint?: string; back?: () => void; right?: ReactNode; scroll?: boolean; logo?: boolean; padBottom?: number }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#FBF6EA' }}>
      <LinearGradient colors={['#FFFDF8', '#F6ECD7']} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[tint, tint === C.deepGreen ? '#0E4526' : '#5C0000']} style={{ paddingTop: 36, paddingBottom: 14, paddingHorizontal: 16, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, borderBottomWidth: 2, borderColor: C.metallicGold, ...shadow }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {back && <Pressable onPress={back} hitSlop={12} accessibilityLabel="Back"><Text style={{ color: '#fff', fontSize: 28, fontFamily: F.body }}>‹</Text></Pressable>}
          {logo && <Logo height={38} />}
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.serif, fontSize: 22, color: '#fff' }}>{title}</Text>
          {right}
        </View>
      </LinearGradient>
      {scroll
        ? <KeyboardAwareScrollViewCompat style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: padBottom + 32 }} showsVerticalScrollIndicator={false}>{children}</KeyboardAwareScrollViewCompat>
        : <View style={{ flex: 1, padding: 16 }}>{children}</View>}
    </View>
  );
}
export const Empty = ({ title, hint }: { title: string; hint?: string }) =>
  <Animated.View entering={FadeIn} style={{ alignItems: 'center', padding: 32 }}><Text style={{ fontFamily: F.display, fontSize: 22, color: C.maroon, textAlign: 'center' }}>{title}</Text>{hint ? <Text style={{ fontFamily: F.body, fontSize: 13, color: C.inkSoft, textAlign: 'center', marginTop: 6 }}>{hint}</Text> : null}</Animated.View>;
export const Chip = ({ label, active, onPress, color = C.deepGreen }: { label: string; active?: boolean; onPress: () => void; color?: string }) =>
  <Pressable onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: active ? color : '#FFFDF5', borderWidth: 1.2, borderColor: active ? color : C.line, marginRight: 8 }}><Text style={{ fontFamily: F.bodyMed, fontSize: 12.5, color: active ? '#FFF8E1' : C.ink }}>{label}</Text></Pressable>;
