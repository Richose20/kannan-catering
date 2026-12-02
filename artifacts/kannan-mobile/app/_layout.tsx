import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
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
  const boot = useAuth((s) => s.boot);
  const ready = useAuth((s) => s.ready);
  useEffect(() => { boot(); }, []);
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWaited(true), 2500); return () => clearTimeout(t); }, []);
  // Wait for saved login state when possible, but never leave the native splash stuck.
  useEffect(() => { if (ready || waited) SplashScreen.hideAsync().catch(() => {}); }, [ready, waited]);
  if (!ready && !waited) return null;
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
