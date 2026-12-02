import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { Screen, Card, GoldButton } from '../../src/components/ui';
import { Logo } from '../../src/components/Logo';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/store/auth';
import { C, F } from '../../src/theme';
export default function Profile() {
  const { user, logout } = useAuth(); const r = useRouter();
  const n = useQuery({ queryKey: ['notifs'], queryFn: () => api<any[]>('/notifications'), enabled: !!user });
  if (!user) return <Redirect href="/(auth)/login" />;
  return <Screen title="Profile"><View style={{ maxWidth: 640, width: '100%', alignSelf: 'center', gap: 12 }}>
    <Card style={{ alignItems: 'center' }}><Logo height={90} /><Text style={{ fontFamily: F.display, fontSize: 28, color: C.maroon, marginTop: 8 }}>{user?.name}</Text><Text style={{ fontFamily: F.body, color: C.inkSoft }}>{user?.phone}{user?.email ? ` · ${user.email}` : ''}</Text></Card>
    <Card delay={80}><Text style={{ fontFamily: F.display, fontSize: 22, color: C.maroon, marginBottom: 6 }}>Notifications</Text>
      {!n.data?.length ? <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>No notifications yet.</Text> : n.data.slice(0, 12).map((x) => <Pressable key={x.id} accessibilityRole="button" onPress={() => { if (!x.readAt) api(`/notifications/${x.id}/read`, { method: 'POST' }).then(() => n.refetch()).catch(() => {}); if (x.requestId) r.push(`/request/${x.requestId}`); }} style={{ paddingVertical: 8, borderBottomWidth: 0.5, borderColor: C.line, flexDirection: 'row', gap: 8 }}><View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 5, backgroundColor: x.readAt ? 'transparent' : C.maroon }} /><View style={{ flex: 1 }}><Text style={{ fontFamily: x.readAt ? F.body : F.bodyBold, fontSize: 13 }}>{x.title}</Text><Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>{x.body}</Text></View></Pressable>)}</Card>
    <GoldButton title="Log out" variant="maroon" onPress={async () => { await logout(); r.replace('/(auth)/login'); }} />
  </View></Screen>;
}
