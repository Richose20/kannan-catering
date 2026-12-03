import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { T, fmtDate, get, inr, label } from '../kit';
import { Badge, B, Between, Chips, DateInput, Empty, Err, H1, Input, Loading, MenuList, Muted, PrefBadge, Rec, Row, Tx } from '../ui';
import { AdminPage, useGo } from '../Shell';

const PENDING = ['submitted', 'under_review', 'changes_requested'];
const ST = ['submitted', 'under_review', 'quote_sent', 'changes_requested', 'quote_approved', 'confirmed', 'completed', 'cancelled'];
export default function Requests() {
  const go = useGo(); const router = useRouter(); const sp = useLocalSearchParams<{ status?: string }>(); const status = sp.status ?? '';
  const setStatus = (v: string) => router.setParams({ status: v || undefined } as never);
  const [q, setQ] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const qs = Object.entries({ status: status === 'pending' ? '' : status, q, from, to }).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const r = useQuery({ queryKey: ['reqs', qs, status], queryFn: () => get<any[]>('/admin/requests?' + qs), refetchInterval: 20_000, select: (d) => status === 'pending' ? d.filter((x) => PENDING.includes(x.status)) : d });
  return <AdminPage perm="requests.view" onRefresh={() => r.refetch()} refreshing={r.isRefetching}>
    <H1>Requests</H1>
    <Chips items={[['', 'All'], ['pending', 'Pending'], ...ST.map((s) => [s, label(s)] as [string, string])]} value={status} onChange={setStatus} />
    <View style={{ gap: 8 }}><Input placeholder="Search mobile, name or request no." value={q} onChangeText={setQ} autoCapitalize="none" />
      <Row><View style={{ flex: 1 }}><DateInput value={from} onChange={setFrom} placeholder="From" allowClear /></View><View style={{ flex: 1 }}><DateInput value={to} onChange={setTo} placeholder="To" allowClear /></View></Row></View>
    {r.isLoading ? <Loading /> : r.error ? <Err e={r.error} /> : !r.data?.length ? <Empty>No requests match.</Empty> :
      r.data.map((x) => <Rec key={x.id} onPress={() => go(`/requests/${x.id}`)}>
        <Between><B style={{ color: T.g3 }}>{x.requestNo}</B><Badge s={x.status} /></Between><B s={15}>{x.customerName}</B>
        <Row wrap><Tx s={12.5}>{label(x.functionType)}</Tx><Tx s={12.5}>{fmtDate(x.eventDate)}{x.eventTime ? ` · ${x.eventTime}` : ''}</Tx><Tx s={12.5}>{x.guestCount} guests</Tx><PrefBadge p={x.foodPref} /></Row>
        <Between><Muted>{x.customerPhone}</Muted><B s={13}>{x.estimatedTotal != null ? inr(x.estimatedTotal) : '—'}</B></Between>
        <MenuList items={x.menu} pkg={x.packageName} max={2} /></Rec>)}
  </AdminPage>;
}
