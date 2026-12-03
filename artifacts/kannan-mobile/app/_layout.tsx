import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { PlayfairDisplay_600SemiBold, PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold } from '@expo-google-fonts/poppins';
import { NotoSansTamil_500Medium, NotoSansTamil_700Bold } from '@expo-google-fonts/noto-sans-tamil';
import { TouchBurstProvider } from '../src/components/TouchBurst';
import { useAuth } from '../src/store/auth';
import { C } from '../src/theme';
import { setBaseUrl } from '@workspace/api-client-react';

const domain = process.env.EXPO_PUBLIC_DOMAIN;
if (domain) setBaseUrl(`https://${domain}`);
SplashScreen.preventAutoHideAsync().catch(() => {});

// Refetch whenever the app returns to the foreground, so admin changes (quotation sent, booking confirmed, payment recorded) show up without a manual refresh.
if (Platform.OS !== 'web') AppState.addEventListener('change', (st) => focusManager.setFocused(st === 'active'));
const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 10_000 } } });
export default function Root() {
  const [fontsLoaded, fontError] = useFonts({ PlayfairDisplay_600SemiBold, PlayfairDisplay_700Bold, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, NotoSansTamil_500Medium, NotoSansTamil_700Bold });
  const boot = useAuth((s) => s.boot);
  useEffect(() => { boot(); }, []);
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWaited(true), 2500); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (fontsLoaded || fontError || waited) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError, waited]);
  // Never block the app on fonts: fall back to system fonts if loading fails or is slow.
  if (!fontsLoaded && !fontError && !waited) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.cream, overflow: 'hidden' }}>
      <KeyboardProvider>
      <TouchBurstProvider>
      <QueryClientProvider client={qc}>
        <Stack screenOptions={{ headerShown: false, animation: 'ios_from_right', contentStyle: { backgroundColor: C.cream } }}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="selected" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom' }} />
        </Stack>
      </QueryClientProvider>
      </TouchBurstProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
