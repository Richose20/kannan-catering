import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { T, fmtDate, get, inr, label, send, useAct } from '../kit';
import { B, Badge, Between, Btn, Empty, Err, H1, H4, Input, LinkTx, Loading, Muted, Rec, Row, Sheet, Tx } from '../ui';
import { AdminPage, useCan, useGo } from '../Shell';

function Detail({ id, onClose }: { id: number; onClose: () => void }) {
  const qc = useQueryClient(); const can = useCan(); const go = useGo(); const { busy, err, run } = useAct(); const [note, setNote] = useState('');
  const q = useQuery({ queryKey: ['cust', id], queryFn: () => get(`/admin/customers/${id}`) }); const c = q.data;
  const li = (k: string | number, children: React.ReactNode) => <View key={k} style={{ paddingVertical: 6, borderTopWidth: 1, borderColor: T.line, gap: 3 }}>{children}</View>;
  return <Sheet title={c ? `${c.name} · ${c.phone}` : 'Customer'} onClose={onClose}>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : <>
      <Muted>{c.email || 'No email'} · Joined {fmtDate(c.createdAt)}</Muted>
      <Row><Btn small kind="ghost" title="Call" onPress={() => Linking.openURL(`tel:${c.phone}`)} /></Row>
      <H4>Requests ({c.requests.length})</H4>{c.requests.length ? c.requests.map((r: any) => li(r.id, <><Between><LinkTx title={r.requestNo} onPress={() => { onClose(); go(`/requests/${r.id}`); }} /><Badge s={r.status} /></Between><Muted>{label(r.functionType)} · {fmtDate(r.eventDate)} · {r.guestCount} guests</Muted></>)) : <Empty>None.</Empty>}
      <H4>Bookings ({c.bookings.length})</H4>{c.bookings.length ? c.bookings.map((b: any) => li(b.id, <><Between><B s={13}>{b.booking_no}</B><Badge s={b.status} /></Between><Muted>{fmtDate(b.event_date)} · {label(b.slot)} · {b.total != null ? inr(b.total) : '—'}</Muted></>)) : <Empty>None.</Empty>}
      <H4>Quotations ({c.quotations.length})</H4>{c.quotations.length ? c.quotations.map((x: any) => li(x.id, <Between><Tx s={13}>{x.quote_no} · v{x.current_version} · for {x.request_no}</Tx><Badge s={x.status} /></Between>)) : <Empty>None.</Empty>}
      <H4>Feedback</H4>{c.feedback.length ? c.feedback.map((f: any) => li(f.id, <Tx s={13}>{f.booking_no}: {'★'.repeat(f.rating)}{f.comment ? ` — ${f.comment}` : ''}</Tx>)) : <Empty>No feedback yet.</Empty>}
      <H4>Notes (staff only)</H4>{c.notes.map((n: any) => <View key={n.id} style={{ backgroundColor: T.kpi, borderRadius: 12, padding: 10 }}><Tx s={13}>{n.note}</Tx><Muted s={11}>{new Date(n.createdAt).toLocaleString('en-IN')}</Muted></View>)}
      {can('crm.manage') && <><Input multiline placeholder="Add a private note…" value={note} onChangeText={setNote} /><Err e={err} />
        <Btn title="Add note" disabled={busy || !note.trim()} onPress={async () => { if (await run(() => send('POST', `/admin/customers/${id}/notes`, { note: note.trim() }))) { setNote(''); qc.invalidateQueries({ queryKey: ['cust', id] }); } }} /></>}</>}
  </Sheet>;
}
export default function Customers() {
  const [q, setQ] = useState(''); const [open, setOpen] = useState<number | null>(null);
  const r = useQuery({ queryKey: ['custs', q], queryFn: () => get<any[]>('/admin/customers' + (q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '')) });
  return <AdminPage perm="crm.view" onRefresh={() => r.refetch()} refreshing={r.isRefetching}><H1>Customers</H1>
    <Input placeholder="Search by mobile number (or name)…" value={q} onChangeText={setQ} keyboardType="default" autoCapitalize="none" />
    {r.isLoading ? <Loading /> : r.error ? <Err e={r.error} /> : !r.data?.length ? <Empty>{q ? 'No customer matches that search.' : 'No customers yet.'}</Empty> :
      r.data.map((c) => <Rec key={c.id} onPress={() => setOpen(c.id)}><Between><B>{c.phone}</B><Muted>Joined {fmtDate(c.created_at)}</Muted></Between><Tx>{c.name}</Tx><Muted>{c.email || '—'} · {c.requests} requests · {c.bookings} bookings</Muted></Rec>)}
    {open && <Detail id={open} onClose={() => setOpen(null)} />}</AdminPage>;
}
