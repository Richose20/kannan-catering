import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fmtDate, get, inr, iso, methodLabel, openPdf, send, useAct } from '../kit';
import { B, Badge, Between, Btn, Card, DateInput, Empty, Err, Field, H1, Input, Kpis, Loading, Muted, Rec, Row, Select, Sheet } from '../ui';
import { AdminPage, useCan } from '../Shell';
import { askPrompt } from '../ui';

const METHODS = ['cash', 'upi', 'bank_transfer', 'card', 'cheque', 'other'];
export default function Payments() {
  const can = useCan(); const qc = useQueryClient(); const { err, run } = useAct();
  const out = useQuery({ queryKey: ['outstanding'], queryFn: () => get<any[]>('/admin/outstanding') });
  const pays = useQuery({ queryKey: ['pays'], queryFn: () => get<any[]>('/admin/payments') });
  const [rec, setRec] = useState<any>(null); const [f, setF] = useState({ amount: '', method: 'upi', reference: '', paidOn: iso(new Date()), note: '' });
  const refresh = () => { ['outstanding', 'pays', 'bi', 'bks'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); };
  const open = (b: any) => { setRec(b); setF({ amount: String(b.balance), method: 'upi', reference: '', paidOn: iso(new Date()), note: '' }); };
  const save = () => run(async () => { await send('POST', `/admin/bookings/${rec.id}/payments`, { amount: Number(f.amount), method: f.method, reference: f.reference || undefined, paidOn: f.paidOn, note: f.note || undefined }); setRec(null); refresh(); });
  const totalDue = (out.data ?? []).reduce((a, x) => a + x.balance, 0);
  return <AdminPage perm="payments.view" onRefresh={() => { out.refetch(); pays.refetch(); }} refreshing={out.isRefetching}><H1>Payments</H1><Err e={err} />
    <Card title={`Outstanding balances${out.data ? ' · ' + inr(totalDue) : ''}`}>
      {out.isLoading ? <Loading /> : out.error ? <Err e={out.error} /> : !out.data?.length ? <Empty>Nothing outstanding.</Empty> : out.data.map((b) => <Rec key={b.id}>
        <Between><B>{b.booking_no}</B><Muted>{fmtDate(b.event_date)}</Muted></Between><Muted>{b.customer_name} · {b.customer_phone}</Muted>
        <Kpis items={[['Total', inr(b.total)], ['Paid', inr(b.paid)], ['Balance', inr(b.balance), 'dn']]} />
        {can('payments.manage') && <Btn kind="primary" small title="Record payment" onPress={() => open(b)} />}</Rec>)}</Card>
    <Card title="Payment history">
      {pays.isLoading ? <Loading /> : pays.error ? <Err e={pays.error} /> : !pays.data?.length ? <Empty>No payments recorded yet.</Empty> : pays.data.map((p) => <Rec key={p.id} dim={p.status === 'void'}>
        <Between><B>{p.receiptNo}</B><Row><Badge s={p.status} /><B>{inr(p.amount)}</B></Row></Between>
        <Muted>{fmtDate(p.paidOn)} · {p.customerName} · {p.bookingNo}</Muted><Muted>{methodLabel(p.method)}{p.reference ? ` · ${p.reference}` : ''}</Muted>
        <Row><Btn small kind="ghost" title="Receipt" onPress={() => run(() => openPdf(`/admin/payments/${p.id}/receipt`))} />
          {can('payments.manage') && p.status === 'received' && <Btn small kind="danger" title="Void" onPress={() => run(async () => { const reason = await askPrompt('Reason for voiding this payment?', { title: 'Void payment', ok: 'Void payment' }); if (reason && reason.trim().length >= 3) { await send('POST', `/admin/payments/${p.id}/void`, { reason: reason.trim() }); refresh(); } })} />}</Row></Rec>)}</Card>
    {rec && <Sheet title={`Record payment · ${rec.booking_no}`} onClose={() => setRec(null)}>
      <Muted>{rec.customer_name} · balance {inr(rec.balance)}</Muted><Err e={err} />
      <Field l="Amount (₹)"><Input keyboardType="decimal-pad" value={f.amount} onChangeText={(x) => setF({ ...f, amount: x })} /></Field>
      <Field l="Method"><Select value={f.method} onChange={(x) => setF({ ...f, method: x })} options={METHODS.map((m) => [m, methodLabel(m)])} /></Field>
      <Field l="Date received"><DateInput max={iso(new Date())} value={f.paidOn} onChange={(x) => setF({ ...f, paidOn: x })} /></Field>
      <Field l="Reference (UPI ID, cheque no.)"><Input value={f.reference} maxLength={80} onChangeText={(x) => setF({ ...f, reference: x })} /></Field>
      <Field l="Note"><Input value={f.note} maxLength={300} onChangeText={(x) => setF({ ...f, note: x })} /></Field>
      <Row><Btn kind="primary" title="Save & issue receipt" disabled={!(Number(f.amount) > 0)} onPress={save} /><Btn title="Cancel" onPress={() => setRec(null)} /></Row></Sheet>}
  </AdminPage>;
}
