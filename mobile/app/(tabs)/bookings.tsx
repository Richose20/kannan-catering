import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Screen, Card, Empty } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { Text, Pressable } from 'react-native';
import { C, F } from '../../src/theme';
// Bookings = requests the admin has confirmed (or completed). Admin confirmation arrives in Phase 2.
export default function Bookings() {
  const r = useRouter(); const q = useQuery({ queryKey: ['requests'], queryFn: () => api<any[]>('/requests'), refetchInterval: 15_000 });
  const b = q.data?.filter((x) => x.status === 'confirmed' || x.status === 'completed') ?? [];
  return <Screen title="Bookings"><View style={{ maxWidth: 640, width: '100%', alignSelf: 'center', gap: 12 }}>
    {!b.length ? <Empty title="No confirmed bookings yet" hint="A booking appears here once our team confirms your approved quotation." /> :
      b.map((x) => <Pressable key={x.id} onPress={() => r.push(`/request/${x.id}`)}><Card><Text style={{ fontFamily: F.bodyBold, color: C.deepGreen }}>{x.requestNo}</Text><Text style={{ fontFamily: F.bodyMed, textTransform: 'capitalize' }}>{x.functionType} · {x.eventDate}</Text><Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>{x.venueName}</Text></Card></Pressable>)}
  </View></Screen>;
}
