import { useQuery } from '@tanstack/react-query';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StaffFrame } from '../../src/components/StaffFrame';
import { Card, Empty } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { C, F } from '../../src/theme';

type Event = { requestId: number; requestNo: string; bookingNo: string | null; date: string; slot: string; status: string; customerName: string; customerPhone: string; functionType: string; guests: number; venue: string };
const day = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export default function StaffCalendar() {
  const router = useRouter();
  const now = new Date();
  const from = day(new Date(now.getFullYear(), now.getMonth(), 1));
  const to = day(new Date(now.getFullYear(), now.getMonth() + 2, 0));
  const calendar = useQuery({ queryKey: ['staff-calendar', from, to], queryFn: () => api<{ events: Event[]; blocked: unknown[] }>(`/admin/calendar?from=${from}&to=${to}`) });
  return <StaffFrame title="Calendar">
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 }}>
      <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 12 }}>Events for {new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })} and next month</Text>
      {calendar.isLoading ? <Empty title="Loading calendar" hint="Fetching events and blocked dates." /> :
        calendar.isError ? <Empty title="Could not load calendar" hint={(calendar.error as Error).message} /> :
          !calendar.data?.events.length ? <Empty title="No events in this period" hint="New requests and confirmed bookings will appear here." /> :
            [...calendar.data.events].sort((a, b) => a.date.localeCompare(b.date)).map((event, index) => <Pressable key={`${event.requestId}-${index}`} accessibilityRole="button" onPress={() => router.push({ pathname: '/(staff)/request-detail/[id]', params: { id: String(event.requestId) } })}>
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ fontFamily: F.bodyBold, color: C.deepGreen }}>{event.bookingNo ?? event.requestNo}</Text>
                  <Text style={{ fontFamily: F.bodyBold, fontSize: 10, color: C.maroon }}>{event.status.replaceAll('_', ' ')}</Text>
                </View>
                <Text style={{ fontFamily: F.bodyMed, color: C.ink, marginTop: 4 }}>{event.date} · {event.slot}</Text>
                <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 11 }}>{event.customerName} · {event.functionType} · {event.guests} guests</Text>
                <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 11 }}>{event.venue}</Text>
              </Card>
            </Pressable>)}
      {calendar.data?.blocked.map((row: any) => <Card key={`blocked-${row.id}`} style={{ borderColor: C.danger }}>
        <Text style={{ fontFamily: F.bodyBold, color: C.danger }}>Blocked date · {row.date}</Text>
        {!!row.reason && <Text style={{ fontFamily: F.body, color: C.inkSoft }}>{row.reason}</Text>}
      </Card>)}
    </ScrollView>
  </StaffFrame>;
}
