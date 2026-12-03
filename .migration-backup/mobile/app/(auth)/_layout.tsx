import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/store/auth';
export default function L() { const u = useAuth((s) => s.user); if (u) return <Redirect href="/(tabs)" />; return <Stack screenOptions={{ headerShown: false }} />; }
