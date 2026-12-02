import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StaffFrame } from '../../src/components/StaffFrame';
import { Card, Empty } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { availableStaffModules } from '../../src/lib/staffModules';
import { useAuth } from '../../src/store/auth';
import { C, F, inr } from '../../src/theme';

type Dashboard = {
  kpis: { newRequests: number; pendingQuotes: number; approvedQuotes: number; confirmedBookings: number; upcomingEvents: number; todaysEvents: number; confirmedValue: number; received: number; balanceDue: number };
  upcoming: Array<{ id: number; bookingNo: string; eventDate: string; slot: string; customerName: string; functionType: string; guests: number; venue: string }>;
};
const stats: Array<[keyof Dashboard['kpis'], string]> = [
  ['newRequests', 'New requests'], ['pendingQuotes', 'Pending quotes'], ['upcomingEvents', 'Upcoming events'], ['balanceDue', 'Balance due'],
];

export default function StaffHome() {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const permissions = user?.permissions ?? [];
  const modules = useMemo(() => availableStaffModules(permissions), [permissions]);
  const dashboard = useQuery({
    queryKey: ['staff-dashboard'],
    queryFn: () => api<Dashboard>('/admin/dashboard'),
    enabled: permissions.includes('dashboard.view'),
    staleTime: 15_000,
  });
  return <StaffFrame title={user?.role === 'super_admin' || user?.role === 'admin' ? 'Admin workspace' : 'Staff workspace'}>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}>
      <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 13 }}>
        Welcome, {user?.name ?? 'team member'}. Your access is limited to the staff tools assigned to your role.
      </Text>
      {dashboard.data?.kpis && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {stats.map(([key, label]) => {
          const value = dashboard.data!.kpis[key];
          return <Card key={key} style={{ width: '48%', flexGrow: 1, minHeight: 84, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 11 }}>{label}</Text>
            <Text style={{ fontFamily: F.display, color: C.deepGreen, fontSize: 24 }}>{key === 'balanceDue' ? inr(Number(value)) : value}</Text>
          </Card>;
        })}
      </View>}
      {dashboard.isError && <Empty title="Dashboard unavailable" hint={(dashboard.error as Error).message} />}
      <View style={{ gap: 9 }}>
        <Text style={{ fontFamily: F.display, fontSize: 20, color: C.maroon }}>Your tools</Text>
        {modules.length === 0 ? <Empty title="No staff tools assigned" hint="Ask an administrator to check your account permissions." /> :
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {modules.map((module) => <Pressable key={module.key} accessibilityRole="button" onPress={() => router.push({ pathname: '/(staff)/module/[key]', params: { key: module.key } })} style={{ width: '48%', flexGrow: 1 }}>
              <Card style={{ minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E7F0E4' }}>
                  <Ionicons name="arrow-forward" size={18} color={C.deepGreen} />
                </View>
                <Text style={{ flex: 1, fontFamily: F.bodyMed, color: C.ink, fontSize: 12 }}>{module.title}</Text>
              </Card>
            </Pressable>)}
          </View>}
      </View>
      {dashboard.data?.upcoming?.length ? <View style={{ gap: 9 }}>
        <Text style={{ fontFamily: F.display, fontSize: 20, color: C.maroon }}>Upcoming events</Text>
        {dashboard.data.upcoming.slice(0, 5).map((event) => <Card key={event.id}>
          <Text style={{ fontFamily: F.bodyBold, color: C.deepGreen }}>{event.bookingNo}</Text>
          <Text style={{ fontFamily: F.bodyMed, color: C.ink }}>{event.eventDate} · {event.slot}</Text>
          <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>{event.customerName} · {event.functionType} · {event.guests} guests</Text>
        </Card>)}
      </View> : null}
    </ScrollView>
  </StaffFrame>;
}
