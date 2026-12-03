import { View, Text, Pressable } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Screen, Card, Empty, GoldButton } from '../../src/components/ui';
import { Skeleton } from '../../src/components/Motifs';
import { api } from '../../src/lib/api';
import { STATUS } from '../../src/lib/status';
import { C, F, inr } from '../../src/theme';
import { useAuth } from '../../src/store/auth';
export default function Requests() {
  const r = useRouter(); const user = useAuth((s) => s.user); const q = useQuery({ queryKey: ['requests'], queryFn: () => api<any[]>('/requests'), refetchInterval: 15_000, enabled: !!user });
  if (!user) return <Redirect href="/(auth)/login" />;
  return (
    <Screen title="My Requests"><View style={{ maxWidth: 640, width: '100%', alignSelf: 'center', gap: 12 }}>
      {q.isLoading ? <Skeleton /> : q.isError ? <Empty title="Could not load requests" hint={(q.error as Error).message} /> : !q.data?.length ? <><Empty title="No requests yet" hint="Choose a menu and send your first catering request." /><GoldButton title="Start a request" onPress={() => r.push('/request/new')} /></> :
        q.data.map((x, i) => <Pressable key={x.id} onPress={() => r.push(`/request/${x.id}`)}><Card delay={i * 60}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontFamily: F.bodyBold, color: C.maroon, fontSize: 14 }}>{x.requestNo}</Text><Text style={{ fontFamily: F.bodyBold, fontSize: 11, color: STATUS[x.status].color }}>{STATUS[x.status].label}</Text></View>
          <Text style={{ fontFamily: F.bodyMed, fontSize: 13, textTransform: 'capitalize', marginTop: 4 }}>{x.functionType} · {x.eventDate}</Text>
          <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>{x.venueName} · {x.guestCount} guests{x.estimatedTotal ? ` · est. ${inr(Number(x.estimatedTotal))}` : ''}</Text></Card></Pressable>)}
    </View></Screen>
  );
}
