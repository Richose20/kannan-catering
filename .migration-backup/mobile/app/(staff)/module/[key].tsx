import { useMemo } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StaffFrame } from '../../../src/components/StaffFrame';
import { Card, Empty } from '../../../src/components/ui';
import { api } from '../../../src/lib/api';
import { staffModules } from '../../../src/lib/staffModules';
import { useAuth } from '../../../src/store/auth';
import { C, F } from '../../../src/theme';

type Row = Record<string, any>;
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function StaffModule() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const user = useAuth((s) => s.user);
  const queryClient = useQueryClient();
  const module = useMemo(() => staffModules.find((item) => item.key === key && user?.permissions?.includes(item.permission)), [key, user?.permissions]);
  const now = new Date();
  const endpoint = module?.key === 'reports'
    ? `${module.endpoint}?from=${now.getFullYear()}-04-01&to=${localDay(now)}`
    : module?.endpoint ?? '';
  const query = useQuery({
    queryKey: ['staff-module', module?.key, endpoint],
    queryFn: () => api<unknown>(endpoint),
    enabled: !!module,
    staleTime: 15_000,
  });
  const completeBooking = useMutation({
    mutationFn: (id: number) => api(`/admin/bookings/${id}/complete`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['staff-module', module?.key] }),
  });
  const rows: Row[] = useMemo(() => {
    if (Array.isArray(query.data)) return query.data as Row[];
    if (query.data && typeof query.data === 'object') {
      const value = query.data as Row;
      if (Array.isArray(value.events)) return value.events;
      if (value.kpis) return Object.entries(value.kpis).map(([title, amount]) => ({ title, amount }));
      return Object.entries(value).map(([title, amount]) => ({ title, amount }));
    }
    return [];
  }, [query.data]);
  if (!module) return <StaffFrame title="Staff tools"><Empty title="Access unavailable" hint="This feature is not assigned to your staff role." /></StaffFrame>;
  return <StaffFrame title={module.title}>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 }}>
      <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 11 }}>Your access: {module.permission.replaceAll('.', ' ')}</Text>
      {query.isLoading ? <Empty title="Loading" hint="Fetching the latest information." /> :
        query.isError ? <Empty title={`Could not load ${module.title.toLowerCase()}`} hint={(query.error as Error).message} /> :
          rows.length === 0 ? <Empty title={`No ${module.title.toLowerCase()} yet`} hint="New records will appear here." /> :
            rows.map((row, index) => <Card key={String(row.id ?? row.bookingNo ?? row.title ?? index)}>
              <Text style={{ fontFamily: F.bodyBold, color: C.deepGreen, fontSize: 13 }}>{module.label(row) || module.title}</Text>
              <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 11, marginTop: 4 }}>{module.detail(row)}</Text>
              {module.key === 'bookings' && row.status === 'confirmed' && user?.permissions?.includes('bookings.manage') &&
                <Pressable accessibilityRole="button" onPress={() => Alert.alert('Complete this booking?', 'This marks the event as completed and notifies the customer.', [
                  { text: 'Not now', style: 'cancel' },
                  { text: 'Complete booking', onPress: () => completeBooking.mutate(Number(row.id)) },
                ])} style={{ alignSelf: 'flex-start', marginTop: 10, backgroundColor: C.deepGreen, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 }}>
                  <Text style={{ fontFamily: F.bodyMed, color: '#fff', fontSize: 11 }}>{completeBooking.isPending ? 'Updating…' : 'Complete booking'}</Text>
                </Pressable>}
            </Card>)}
      {module.key === 'reports' && !!query.data && <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: F.display, color: C.maroon, fontSize: 19 }}>Period totals</Text>
        <Card><Text style={{ fontFamily: F.bodyMed, color: C.ink }}>Revenue: ₹{Number((query.data as Row).totals?.revenue ?? 0).toLocaleString('en-IN')}</Text>
          <Text style={{ fontFamily: F.bodyMed, color: C.ink }}>Expenses: ₹{Number((query.data as Row).totals?.expenses ?? 0).toLocaleString('en-IN')}</Text>
          <Text style={{ fontFamily: F.bodyMed, color: C.deepGreen }}>Profit: ₹{Number((query.data as Row).totals?.profit ?? 0).toLocaleString('en-IN')}</Text>
        </Card>
      </View>}
    </ScrollView>
  </StaffFrame>;
}
