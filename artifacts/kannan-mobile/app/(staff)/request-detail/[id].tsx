import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StaffFrame } from '../../../src/components/StaffFrame';
import { Card, Empty } from '../../../src/components/ui';
import { api } from '../../../src/lib/api';
import { useAuth } from '../../../src/store/auth';
import { C, F, inr } from '../../../src/theme';

type RequestDetails = {
  id: number; requestNo: string; customerName: string; customerPhone: string; functionType: string; eventDate: string;
  eventTime: string | null; guestCount: number; venueName: string; status: string; estimatedTotal: number | null;
  internalNotes: string | null; items: Array<{ id: number; nameTa: string; quantity: number }>;
  quotation: { quoteNo: string; status: string; currentVersion: number } | null;
};

export default function StaffRequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const canManage = useAuth((s) => s.user?.permissions?.includes('requests.manage') ?? false);
  const request = useQuery({ queryKey: ['staff-request', id], queryFn: () => api<RequestDetails>(`/admin/requests/${id}`), enabled: !!id });
  const update = useMutation({
    mutationFn: () => api(`/admin/requests/${id}`, { method: 'PATCH', json: { status: 'under_review' } }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['staff-request', id] }); await queryClient.invalidateQueries({ queryKey: ['staff-requests'] }); },
  });
  const data = request.data;
  return <StaffFrame title={data?.requestNo ?? 'Request details'}>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 }}>
      {request.isLoading ? <Empty title="Loading request" hint="Fetching the customer’s event details." /> :
        request.isError ? <Empty title="Could not load request" hint={(request.error as Error).message} /> : data ? <>
          <Card>
            <Text style={{ fontFamily: F.display, color: C.maroon, fontSize: 21 }}>{data.customerName}</Text>
            <Text style={{ fontFamily: F.body, color: C.inkSoft }}>{data.customerPhone}</Text>
            <Text style={{ fontFamily: F.bodyMed, color: C.ink, marginTop: 8 }}>{data.functionType} · {data.eventDate}</Text>
            <Text style={{ fontFamily: F.body, color: C.inkSoft }}>{data.eventTime ?? 'Time to be confirmed'} · {data.guestCount} guests</Text>
            <Text style={{ fontFamily: F.body, color: C.inkSoft }}>{data.venueName}</Text>
            <Text style={{ fontFamily: F.bodyBold, color: C.deepGreen, marginTop: 8 }}>Status: {data.status.replaceAll('_', ' ')}</Text>
            {data.estimatedTotal != null && <Text style={{ fontFamily: F.bodyMed, color: C.ink }}>Estimate: {inr(data.estimatedTotal)}</Text>}
          </Card>
          <Card>
            <Text style={{ fontFamily: F.display, color: C.maroon, fontSize: 19, marginBottom: 5 }}>Selected menu</Text>
            {data.items.length ? data.items.map((item) => <Text key={item.id} style={{ fontFamily: F.body, fontSize: 12, color: C.ink, paddingVertical: 3 }}>{item.quantity} × {item.nameTa}</Text>) :
              <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 12 }}>No menu items attached.</Text>}
          </Card>
          <Card>
            <Text style={{ fontFamily: F.display, color: C.maroon, fontSize: 19 }}>Quotation</Text>
            <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 12, marginTop: 4 }}>{data.quotation ? `${data.quotation.quoteNo} · ${data.quotation.status} · version ${data.quotation.currentVersion}` : 'No quotation has been created yet.'}</Text>
          </Card>
          {canManage && !['confirmed', 'completed', 'cancelled', 'under_review'].includes(data.status) && <Pressable accessibilityRole="button" onPress={() => Alert.alert('Mark as under review?', 'The customer request will move to the review queue.', [
            { text: 'Keep current status', style: 'cancel' },
            { text: 'Mark under review', onPress: () => update.mutate() },
          ])} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: C.deepGreen }}>
            <Text style={{ color: '#fff', fontFamily: F.bodyBold }}>{update.isPending ? 'Updating…' : 'Mark under review'}</Text>
          </Pressable>}
          {update.isError && <Text style={{ color: C.danger, fontFamily: F.body }}>{(update.error as Error).message}</Text>}
        </> : null}
    </ScrollView>
  </StaffFrame>;
}
