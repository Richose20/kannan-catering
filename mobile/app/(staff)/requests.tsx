import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StaffFrame } from '../../src/components/StaffFrame';
import { Card, Empty } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/store/auth';
import { C, F, inr } from '../../src/theme';

type RequestRow = { id: number; requestNo: string; customerName: string; customerPhone: string; functionType: string; eventDate: string; guestCount: number; status: string; venueName: string; estimatedTotal: number | null };

export default function StaffRequests() {
  const router = useRouter();
  const canManage = useAuth((s) => s.user?.permissions?.includes('requests.manage') ?? false);
  const [search, setSearch] = useState('');
  const requests = useQuery({ queryKey: ['staff-requests'], queryFn: () => api<RequestRow[]>('/admin/requests'), refetchInterval: 20_000 });
  const filtered = (requests.data ?? []).filter((row) => !search.trim() || `${row.requestNo} ${row.customerName} ${row.customerPhone}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <StaffFrame title="Requests">
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      <TextInput value={search} onChangeText={setSearch} placeholder="Search requests or customers" placeholderTextColor="#8A7868" accessibilityLabel="Search requests" style={{ backgroundColor: '#fff', borderColor: C.line, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, fontFamily: F.body, color: C.ink }} />
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 22 }}>
        {requests.isLoading ? <Empty title="Loading requests" hint="Fetching the latest customer requests." /> :
          requests.isError ? <Empty title="Could not load requests" hint={(requests.error as Error).message} /> :
            filtered.length === 0 ? <Empty title="No requests found" hint="Try another search." /> :
              filtered.map((row) => <Pressable key={row.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/(staff)/request-detail/[id]', params: { id: String(row.id) } })}>
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ flex: 1, fontFamily: F.bodyBold, fontSize: 13, color: C.deepGreen }}>{row.requestNo}</Text>
                    <Text style={{ fontFamily: F.bodyBold, fontSize: 10, color: C.maroon }}>{row.status.replaceAll('_', ' ')}</Text>
                  </View>
                  <Text style={{ fontFamily: F.bodyMed, color: C.ink, marginTop: 5 }}>{row.customerName} · {row.functionType}</Text>
                  <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 11 }}>{row.eventDate} · {row.guestCount} guests · {row.venueName}</Text>
                  {row.estimatedTotal != null && <Text style={{ fontFamily: F.bodyMed, color: C.deepGreen, fontSize: 12, marginTop: 3 }}>{inr(row.estimatedTotal)}</Text>}
                  <Text style={{ fontFamily: F.body, color: canManage ? C.deepGreen : C.inkSoft, fontSize: 10, marginTop: 7 }}>{canManage ? 'Open request and update status' : 'View request details'}</Text>
                </Card>
              </Pressable>)}
      </ScrollView>
    </View>
  </StaffFrame>;
}
