import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/store/auth';
import { DialogHost } from '../../src/admin/ui';
import { T } from '../../src/admin/kit';

export default function StaffLayout() {
  const { user, ready } = useAuth();
  if (ready && !user) return <Redirect href="/(auth)/login" />;
  if (ready && user?.role === 'customer') return <Redirect href="/(tabs)" />;
  return <>
    <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: T.cream } }} />
    <DialogHost />
  </>;
}
