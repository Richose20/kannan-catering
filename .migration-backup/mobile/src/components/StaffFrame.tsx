import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../store/auth';
import { C, F } from '../theme';

const tabs = [
  { route: '/(staff)', label: 'Home', icon: 'grid-outline' as const, permission: 'dashboard.view' },
  { route: '/(staff)/requests', label: 'Requests', icon: 'clipboard-outline' as const, permission: 'requests.view' },
  { route: '/(staff)/calendar', label: 'Calendar', icon: 'calendar-outline' as const, permission: 'calendar.view' },
  { route: '/(staff)/more', label: 'More', icon: 'apps-outline' as const, permission: null },
];

export function StaffFrame({ title, children, scroll = true }: { title: string; children: ReactNode; scroll?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const permissions = user?.permissions ?? [];
  return (
    <View style={{ flex: 1, backgroundColor: '#FBF6EA' }}>
      <View style={{ backgroundColor: C.deepGreen, paddingTop: 12, paddingHorizontal: 18, paddingBottom: 15 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#EEDB9A', fontFamily: F.bodyMed, fontSize: 10, letterSpacing: 1.5 }}>KANNAN A TO Z CATERING</Text>
            <Text style={{ color: '#fff', fontFamily: F.display, fontSize: 24 }}>{title}</Text>
          </View>
          <Pressable onPress={() => void logout()} accessibilityRole="button" accessibilityLabel="Sign out" style={{ padding: 10 }}>
            <Ionicons name="log-out-outline" size={23} color="#fff" />
          </Pressable>
        </View>
        <Text style={{ color: '#D6E5D5', fontFamily: F.body, fontSize: 11, marginTop: 4 }}>{user?.name ?? 'Staff'} · {(user?.role ?? '').replaceAll('_', ' ')}</Text>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
      <View style={{ minHeight: 67, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: '#fff', borderTopWidth: 1, borderColor: C.line, paddingBottom: 5 }}>
        {tabs.filter((t) => !t.permission || permissions.includes(t.permission)).map((tab) => {
          const active = tab.label === 'Home' ? pathname === '/' :
            tab.label === 'More' ? !pathname.startsWith('/requests') && !pathname.startsWith('/calendar') && pathname !== '/' :
              pathname.startsWith(`/${tab.label.toLowerCase()}`);
          return <Pressable key={tab.route} onPress={() => router.replace(tab.route as never)} accessibilityRole="button" accessibilityLabel={tab.label} style={{ alignItems: 'center', justifyContent: 'center', minWidth: 64, minHeight: 52, gap: 3 }}>
            <Ionicons name={tab.icon} size={21} color={active ? C.deepGreen : C.inkSoft} />
            <Text style={{ fontFamily: F.bodyMed, fontSize: 10, color: active ? C.deepGreen : C.inkSoft }}>{tab.label}</Text>
          </Pressable>;
        })}
      </View>
    </View>
  );
}
