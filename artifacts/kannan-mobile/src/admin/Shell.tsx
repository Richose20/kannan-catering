// Native port of the uploaded admin App.tsx shell: sticky topbar (title, bell, avatar), floating tabbar, "Everything" sheet.
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../store/auth';
import { FONT, META, NAV, T, TAB, get, label, route, shadow } from './kit';
import { Icon } from './icons';
import { Btn, Empty } from './ui';
import { KeyboardAwareScrollViewCompat } from '../components/KeyboardAwareScrollViewCompat';

export const useCan = () => { const perms = useAuth((s) => s.user?.permissions); return (p: string) => !!perms?.includes(p); };
export const useGo = () => { const r = useRouter(); return (web: string) => r.push(route(web) as never); };
const hue = (to: string) => META[to]?.[1] ?? '#0A84FF';
const initialsOf = (n: string) => n.split(' ').filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase();

function activeKey(path: string) {
  if (path === '/' || path === '') return '/';
  if (path.startsWith('/request-detail')) return '/requests';
  if (path.startsWith('/workspace')) return '/bookings';
  return '/' + path.split('/')[1];
}

export function AdminPage({ children, perm, scroll = true, onRefresh, refreshing = false, form }: { children: ReactNode; perm?: string | string[]; scroll?: boolean; onRefresh?: () => void; refreshing?: boolean; form?: boolean }) {
  const ins = useSafeAreaInsets(); const router = useRouter(); const path = usePathname(); const can = useCan();
  const { user, logout } = useAuth(); const [sheet, setSheet] = useState(false);
  const bell = useQuery({ queryKey: ['bell'], queryFn: () => get('/admin/dashboard'), enabled: !!user, refetchInterval: 20000 });
  const newReq: number = bell.data?.kpis?.newRequests ?? 0;
  const nav = NAV.filter(([, , p]) => can(p)); const tabs = nav.filter(([to]) => TAB.includes(to)); const act = activeKey(path);
  const initials = initialsOf(user?.name || label(user?.role ?? 'staff'));
  const go = (to: string) => { setSheet(false); router.navigate(route(to) as never); };
  const signOut = () => { setSheet(false); void logout().then(() => router.replace('/(auth)/login' as never)); };
  const allowed = !perm || (Array.isArray(perm) ? perm.some(can) : can(perm));
  const body = allowed ? children : <Empty>Your staff role does not include access to this page.</Empty>;
  const pad = { padding: 16, paddingBottom: ins.bottom + 110, gap: 14 };
  const rc = onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.g2} /> : undefined;
  return <View style={{ flex: 1, backgroundColor: T.cream }}>
    <View style={[{ paddingTop: ins.top + 8, paddingBottom: 10, paddingHorizontal: 16, backgroundColor: T.ivory, borderBottomWidth: 1, borderColor: T.line, flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 2 }, shadow]}>
      <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ fontFamily: FONT.display, fontSize: 19, color: T.g1 }}>Kannan A to Z Catering</Text><Text style={{ fontFamily: FONT.body, fontSize: 12.5, color: T.soft }}>Admin Portal</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Notifications: ${newReq} new request${newReq === 1 ? '' : 's'}`} onPress={() => go('/requests?status=submitted')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon n="bell" size={24} color={T.g1} />{newReq > 0 && <View style={{ position: 'absolute', top: 3, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: '#D64545', borderWidth: 2, borderColor: T.cream, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: FONT.bold, fontSize: 10, color: '#fff' }}>{newReq}</Text></View>}</Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Menu" onPress={() => setSheet(true)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#E8723A', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FF375F' }}>
        <Text style={{ fontFamily: FONT.bold, fontSize: 13, color: '#fff' }}>{initials}</Text></Pressable>
    </View>
    {scroll ? (form ? <KeyboardAwareScrollViewCompat keyboardShouldPersistTaps="handled" contentContainerStyle={pad} refreshControl={rc}>{body}</KeyboardAwareScrollViewCompat>
      : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={pad} refreshControl={rc}>{body}</ScrollView>) : <View style={{ flex: 1 }}>{body}</View>}
    <View style={[{ position: 'absolute', left: 12, right: 12, bottom: Math.max(12, ins.bottom), flexDirection: 'row', padding: 6, borderRadius: 26, backgroundColor: 'rgba(255,253,247,0.97)', borderWidth: 1, borderColor: T.line }, { shadowColor: '#082E19', shadowOpacity: 0.2, shadowRadius: 17, shadowOffset: { width: 0, height: 12 }, elevation: 10 }]}>
      {[...tabs.map(([to, l]) => [to, l === 'Dashboard' ? 'Home' : l, META[to][0]] as const), ['__more', 'More', 'more'] as const].map(([to, l, ic]) => {
        const on = to === '__more' ? sheet : act === to;
        return <Pressable key={to} accessibilityRole="tab" accessibilityLabel={l} accessibilityState={{ selected: on }} onPress={() => to === '__more' ? setSheet(true) : go(to)}
          style={{ flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 20, gap: 2, backgroundColor: on ? 'rgba(31,107,60,0.13)' : 'transparent' }}>
          <Icon n={ic} size={23} color={on ? T.g1 : '#8A856E'} /><Text style={{ fontFamily: FONT.bold, fontSize: 10.5, color: on ? T.g1 : '#8A856E' }}>{l}</Text></Pressable>;
      })}
    </View>
    <Modal transparent visible={sheet} animationType="slide" onRequestClose={() => setSheet(false)}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(8,46,25,0.38)' }} onPress={() => setSheet(false)} accessibilityLabel="Close menu" />
      <View style={{ backgroundColor: T.ivory, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: ins.bottom + 14, paddingHorizontal: 18 }}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(110,100,60,0.25)', marginTop: 8 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
          <View><Text style={{ fontFamily: FONT.bold, fontSize: 19, color: T.g1 }}>Everything</Text><Text style={{ fontFamily: FONT.body, fontSize: 12, color: T.soft }}>{user?.name || 'Staff'} · {label(user?.role ?? '')}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setSheet(false)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(120,110,150,0.12)', alignItems: 'center', justifyContent: 'center' }}><Icon n="close" size={16} color={T.soft} /></Pressable></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, paddingVertical: 8 }}>
          {nav.map(([to, l]) => <Pressable key={to} accessibilityRole="button" accessibilityLabel={l} onPress={() => go(to)} style={{ width: '25%', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: hue(to), alignItems: 'center', justifyContent: 'center', shadowColor: hue(to), shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}><Icon n={META[to][0]} size={26} color="#fff" /></View>
            <Text numberOfLines={1} style={{ fontFamily: FONT.med, fontSize: 11.5, color: T.ink }}>{l}</Text></Pressable>)}
        </View>
        <Btn kind="danger" title="Sign out" icon="logout" onPress={signOut} style={{ marginTop: 10 }} />
      </View>
    </Modal>
  </View>;
}
