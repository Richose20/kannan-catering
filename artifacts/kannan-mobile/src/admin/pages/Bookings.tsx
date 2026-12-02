import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { T, fmtDate, get, inr, label, send, useAct } from '../kit';
import { Badge, B, Between, Btn, Chips, Empty, Err, H1, Input, Kpis, LinkTx, Loading, MenuList, Muted, PrefBadge, Rec, Row, Tx, askConfirm, askPrompt } from '../ui';
import { AdminPage, useCan, useGo } from '../Shell';
import InvoiceModal from '../InvoiceModal';

const today = () => new Date().toISOString().slice(0, 10);
const FILTERS: [string, string][] = [['all', 'All'], ['upcoming', 'Upcoming'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled'], ['payment_pending', 'Payment pending'], ['veg', 'Veg'], ['non_veg', 'Non-Veg']];
const keep: Record<string, (b: any) => boolean> = {
  all: () => true, upcoming: (b) => b.status === 'confirmed' && String(b.eventDate).slice(0, 10) >= today(), confirmed: (b) => b.status === 'confirmed', completed: (b) => b.status === 'completed', cancelled: (b) => b.status === 'cancelled',
  payment_pending: (b) => b.status !== 'cancelled' && Number(b.grandTotal ?? 0) - Number(b.paid ?? 0) > 0, veg: (b) => b.foodPref === 'veg', non_veg: (b) => b.foodPref === 'non_veg' || b.foodPref === 'both' };

export default function Bookings() {
  const router = useRouter(); const sp = useLocalSearchParams<{ filter?: string }>(); const filter = FILTERS.some(([k]) => k === sp.filter) ? sp.filter! : 'all';
  const [qtext, setQtext] = useState(''); const qc = useQueryClient(); const can = useCan(); const go = useGo(); const { err, run } = useAct();
  const q = useQuery({ queryKey: ['bks'], queryFn: () => get<any[]>('/admin/bookings'), refetchInterval: 30_000 });
  const [inv, setInv] = useState<{ id: number; fresh?: boolean } | null>(null);
  const done = () => { ['bks', 'cal', 'bi', 'bi-insights', 'bell'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); };
  const rows = (q.data ?? []).filter(keep[filter]).filter((b) => !qtext || `${b.bookingNo} ${b.customerName} ${b.customerPhone} ${b.venueName}`.toLowerCase().includes(qtext.toLowerCase()));
  const bal = (b: any) => Math.max(0, Number(b.grandTotal ?? 0) - Number(b.paid ?? 0));
  return <AdminPage perm="calendar.view" onRefresh={() => q.refetch()} refreshing={q.isRefetching}><H1>Bookings</H1>
    {inv && <InvoiceModal bookingId={inv.id} justCompleted={inv.fresh} onClose={() => setInv(null)} />}
    <Chips items={FILTERS} value={filter} onChange={(k) => router.setParams({ filter: k === 'all' ? undefined : k } as never)} />
    <Input placeholder="Search booking, customer, mobile or venue" value={qtext} onChangeText={setQtext} /><Err e={err} />
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : !rows.length ? <Empty>No bookings match this filter.</Empty> : rows.map((b) => <Rec key={b.id}>
      <Between><LinkTx title={b.bookingNo} onPress={() => go(`/requests/${b.requestId}`)} /><Badge s={b.status} /></Between><B s={15}>{b.customerName}</B>
      <Row wrap><Tx s={12.5}>{label(b.functionType)}</Tx><Tx s={12.5}>{fmtDate(b.eventDate)} · {label(b.slot)}{b.eventTime ? ` · ${b.eventTime}` : ''}</Tx><Tx s={12.5}>{b.guestCount} guests</Tx><PrefBadge p={b.foodPref} /></Row>
      <Muted>{b.venueName} · {b.customerPhone}</Muted>
      <Kpis items={[['Quotation', b.grandTotal != null ? inr(b.grandTotal) : '—'], ['Advance', inr(b.paid)], ['Balance', b.grandTotal != null ? inr(bal(b)) : '—']]} />
      <MenuList items={b.menu} max={2} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {can('workspace.view') && b.status !== 'cancelled' && <Btn small kind="ghost" title="Workspace" onPress={() => go(`/bookings/${b.id}/workspace`)} />}
        {can('payments.view') && b.status === 'completed' && <Btn small kind="primary" title="Invoice" onPress={() => setInv({ id: b.id })} />}
        {can('bookings.manage') && b.status === 'confirmed' && <>
          <Btn small kind="ghost" title="Complete" onPress={() => run(async () => { if (await askConfirm(`Mark ${b.bookingNo} (${b.customerName}) as completed? The customer will be notified and you can send the invoice next.`, { title: 'Complete event', ok: 'Mark completed' })) { await send('POST', `/admin/bookings/${b.id}/complete`); done(); setInv({ id: b.id, fresh: true }); } })} />
          <Btn small kind="danger" title="Cancel" onPress={() => run(async () => { const reason = await askPrompt('Reason for cancelling this booking?', { title: 'Cancel booking', ok: 'Cancel booking' }); if (reason && reason.trim().length >= 3) { await send('POST', `/admin/bookings/${b.id}/cancel`, { reason: reason.trim() }); done(); } })} /></>}
      </View></Rec>)}
    <View style={{ height: 1, backgroundColor: T.line, opacity: 0 }} />
  </AdminPage>;
}
