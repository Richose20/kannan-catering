import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { api } from './api';

/** Registers this device for push notifications. Silent no-op on web, in Expo Go, or when permission/project id is missing. */
export async function registerPush() {
  if (Platform.OS === 'web') return;
  try {
    const Device = await import('expo-device'); if (!Device.isDevice) return;
    const N = await import('expo-notifications');
    N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
    if (Platform.OS === 'android') await N.setNotificationChannelAsync('default', { name: 'Updates', importance: N.AndroidImportance.HIGH });
    let { status } = await N.getPermissionsAsync(); if (status !== 'granted') ({ status } = await N.requestPermissionsAsync()); if (status !== 'granted') return;
    const projectId = (Constants.expoConfig?.extra as any)?.eas?.projectId ?? (Constants as any).easConfig?.projectId; if (!projectId) return;
    // Remote push is unavailable in stock Expo Go. Local handling and in-app
    // notifications remain available; standalone binaries retain registration.
    if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;
    const { data } = await N.getExpoPushTokenAsync({ projectId });
    await api('/notifications/push-token', { method: 'POST', json: { token: data, platform: Platform.OS } });
  } catch { /* push is best-effort; in-app notifications still work */ }
}
