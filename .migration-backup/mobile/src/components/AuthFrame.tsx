import { ReactNode } from 'react';
import { ScrollView, View, KeyboardAvoidingView, Platform, Text, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {FadeIn, FadeInDown } from 'react-native-reanimated';
import { Logo } from './Logo';
import { IMG } from '../assets';
import { C, F, shadow } from '../theme';
export function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { width } = useWindowDimensions(); const W = Math.min(width, 520);
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', alignItems: 'center' }}>
      <View style={{ width: W, flex: 1 }}>
        <Image source={IMG.splashGarland} contentFit="cover" style={{ position: 'absolute', top: 0, width: W, height: W * 0.5 }} />
        <LinearGradient colors={['rgba(255,255,255,0)', '#fff']} style={{ position: 'absolute', top: W * 0.5 - 50, width: W, height: 50 }} />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ padding: 20, paddingTop: W * 0.42, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
            <Logo height={110} framed={false} blend />
            <Animated.View entering={FadeIn.delay(120).duration(400)} style={{ width: '100%', backgroundColor: '#FFFDF8', borderRadius: 24, padding: 22, marginTop: 14, borderWidth: 1, borderColor: '#EFE3C8', ...shadow }}>
              <Text style={{ fontFamily: F.serif, fontSize: 28, color: C.deepGreen }}>{title}</Text>
              <Text style={{ fontFamily: F.body, fontSize: 13, color: C.inkSoft, marginBottom: 18 }}>{subtitle}</Text>
              {children}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}
