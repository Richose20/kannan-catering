import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/store/auth';

export default function StaffLayout() {
  const { user, ready } = useAuth();
  if (ready && !user) return <Redirect href="/(auth)/login" />;
  if (ready && user?.role === 'customer') return <Redirect href="/(tabs)" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FBF6EA' } }} />;
}
