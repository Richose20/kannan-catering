import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { T, fmtDate, get, inr, label, send, useAct } from '../kit';
import { B, Badge, Between, Btn, Card, DL, DateInput, Empty, Err, FoodDot, H1, Input, Kpis, LinkTx, Loading, Muted, Rec, Row, Select, Ta, Tx, askConfirm } from '../ui';
import { AdminPage, useCan, useGo } from '../Shell';
import InvoiceModal from '../InvoiceModal';

export default function Workspace() {
  const { id } = useLocalSearchParams<{ id: string }>(); const can = useCan(); const go = useGo(); const qc = useQueryClient(); const { err, run } = useAct();
  const q = useQuery({ queryKey: ['ws', id], queryFn: () => get<any>(`/admin/bookings/${id}/workspace`) });
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => get<any[]>('/admin/staff'), enabled: can('staff.manage') });
  const pl = useQuery({ queryKey: ['ws-pl', id], queryFn: () => get<any>(`/admin/bi/event/${id}`), enabled: can('reports.view') }); const [est, setEst] = useState<string | null>(null);
  const [inv, setInv] = useState<{ fresh?: boolean } | null>(null); const [t, setT] = useState({ title: '', dueDate: '', assignedTo: '' }); const [notes, setNotes] = useState<string | null>(null);
  const manage = can('workspace.manage'); const refresh = () => qc.invalidateQueries({ queryKey: ['ws', id] });
  if (q.isLoading) return <AdminPage perm="workspace.view"><Loading /><Loading /></AdminPage>;
  if (q.error) return <AdminPage perm="workspace.view"><Err e={q.error} /><Btn title="Retry" onPress={() => q.refetch()} /></AdminPage>;
  const d = q.data; const e = d.event;
  return <AdminPage perm="workspace.view" form onRefresh={() => { q.refetch(); pl.refetch(); }} refreshing={q.isRefetching}>
    <View><LinkTx title="← Bookings" onPress={() => go('/bookings')} /><H1>{d.booking.bookingNo} · Event workspace</H1></View>
    <Row wrap>{can('bookings.manage') && d.booking.status === 'confirmed' && <Btn kind="primary" icon="check" title="Mark event completed" onPress={() => run(async () => { if (await askConfirm(`Mark ${d.booking.bookingNo} as completed? The customer will be notified and you can send the invoice next.`, { title: 'Complete event', ok: 'Mark completed' })) { await send('POST', `/admin/bookings/${id}/complete`); ['bks', 'cal', 'bi', 'bell'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); await refresh(); setInv({ fresh: true }); } })} />}
      {can('payments.view') && d.booking.status === 'completed' && <><Badge s="completed" /><Btn kind="primary" title="Send invoice" onPress={() => setInv({})} /></>}</Row>
    {inv && <InvoiceModal bookingId={Number(id)} justCompleted={inv.fresh} onClose={() => setInv(null)} />}<Err e={err} />
    <Card title="Event"><DL rows={[['Customer', `${e.customerName} · ${e.customerPhone}`], ['Function', label(e.functionType)], ['Date', `${fmtDate(d.booking.eventDate)} · ${label(d.booking.slot)} (${e.eventTime})`], ['Venue', `${e.venueName}, ${e.venueAddress}`], ['Guests', `${e.guests} · ${label(e.foodPref)}`]]} /></Card>
    <Card title="Menu">{d.menu.length ? d.menu.map((m: any, i: number) => <Row key={i}><FoodDot t={m.food_type} /><Ta s={13}>{m.name_ta}{m.quantity > 1 ? ` × ${m.quantity}` : ''}</Ta></Row>) : <Muted>Package menu applies — see the quotation.</Muted>}</Card>
    {pl.data && <Card title="Event profitability">
      <Kpis items={[['Booking value', inr(pl.data.revenue)], ['Received', inr(pl.data.collected)], ['Balance', inr(pl.data.balance)], ['Estimated cost (planned)', pl.data.estimatedCost != null ? inr(pl.data.estimatedCost) : 'Not set'], ['Actual expenses (recorded)', inr(pl.data.actualCost)], ['Actual profit', `${inr(pl.data.actualProfit)} · ${pl.data.margin}%`, pl.data.actualProfit < 0 ? 'dn' : 'up']]} />
      {pl.data.expectedProfit != null && <Muted>Expected profit {inr(pl.data.expectedProfit)} · cost variance {pl.data.costVariance > 0 ? '+' : ''}{inr(pl.data.costVariance)} against plan.</Muted>}
      {can('expenses.manage') && <Row wrap><View style={{ flex: 1, minWidth: 140 }}><Input keyboardType="decimal-pad" placeholder="Estimated cost (₹)" value={est ?? String(pl.data.estimatedCost ?? '')} onChangeText={setEst} /></View>
        <Btn title="Save estimate" disabled={est === null} onPress={() => run(async () => { await send('PUT', `/admin/bookings/${id}/estimate`, { estimatedCost: est === '' ? null : Number(est) }); setEst(null); pl.refetch(); })} /><Btn kind="ghost" title="Add expense" onPress={() => go('/expenses?new=1')} /></Row>}
      {pl.data.expenses.map((x: any) => <Between key={x.id} style={{ borderTopWidth: 1, borderColor: T.line, paddingTop: 6 }}><View><Tx s={13}>{label(x.category)} · {x.vendor ?? '—'}</Tx><Muted>{fmtDate(x.spent_on)}</Muted></View><B s={13}>{inr(x.amount)}</B></Between>)}</Card>}
    <Card title="Tasks">
      {manage && <View style={{ gap: 8 }}><Input placeholder="New task, e.g. Load vessels" value={t.title} maxLength={160} onChangeText={(x) => setT({ ...t, title: x })} />
        <Row><View style={{ flex: 1 }}><DateInput value={t.dueDate} onChange={(x) => setT({ ...t, dueDate: x })} placeholder="Due date" allowClear /></View>
          <View style={{ flex: 1 }}><Select title="Assign to" value={t.assignedTo} onChange={(x) => setT({ ...t, assignedTo: x })} options={[['', 'Unassigned'], ...(staff.data ?? []).filter((s) => s.active).map((s) => [String(s.id), `${s.name} · ${label(s.role)}`] as [string, string])]} /></View></Row>
        <Btn kind="primary" title="Add" disabled={t.title.trim().length < 2} onPress={() => run(async () => { await send('POST', `/admin/bookings/${id}/tasks`, { title: t.title.trim(), dueDate: t.dueDate || null, assignedTo: t.assignedTo ? Number(t.assignedTo) : null }); setT({ title: '', dueDate: '', assignedTo: '' }); refresh(); })} /></View>}
      {!d.tasks.length ? <Empty>No tasks yet.</Empty> : d.tasks.map((k: any) => <Rec key={k.id}>
        <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 14, color: T.ink, textDecorationLine: k.status === 'done' ? 'line-through' : 'none', opacity: k.status === 'done' ? 0.6 : 1 }}>{k.title}</Text>
        <Muted>{k.assignee_name ?? '—'} · Due {fmtDate(k.due_date)}</Muted>
        <Row><View style={{ flex: 1 }}><Select title="Task status" value={k.status} onChange={(x) => run(async () => { await send('PATCH', `/admin/tasks/${k.id}`, { status: x }); refresh(); })} options={[['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']]} /></View>
          {manage && <Btn small kind="ghost" title="Remove" onPress={() => run(async () => { await send('DELETE', `/admin/tasks/${k.id}`); refresh(); })} />}</Row></Rec>)}</Card>
    <Card title="Notes for the team">{manage ? <><Input multiline maxLength={5000} value={notes ?? d.booking.workspaceNotes ?? ''} onChangeText={setNotes} placeholder="Gate timings, contact at venue, special instructions…" />
      <Btn kind="primary" title="Save notes" disabled={notes === null} onPress={() => run(async () => { await send('PUT', `/admin/bookings/${id}/workspace-notes`, { notes }); setNotes(null); refresh(); })} /></> : d.booking.workspaceNotes ? <Tx>{d.booking.workspaceNotes}</Tx> : <Muted>No notes.</Muted>}</Card>
  </AdminPage>;
}
