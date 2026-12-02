import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, get, inr, fmtDate, label, iso, openPdf } from '../api';
const methodLabel = (m: string) => m === 'upi' ? 'UPI' : label(m);
import { useAuth } from '../auth';
import { Card, Empty, Err, Field, Loading, Modal, useAct } from '../ui';
import { askPrompt } from '../dialog';

const METHODS = ['cash', 'upi', 'bank_transfer', 'card', 'cheque', 'other'];
export default function Payments() {
  const { can } = useAuth(); const qc = useQueryClient(); const { err, run } = useAct();
  const out = useQuery({ queryKey: ['outstanding'], queryFn: () => get<any[]>('/admin/outstanding') });
  const pays = useQuery({ queryKey: ['pays'], queryFn: () => get<any[]>('/admin/payments') });
  const [rec, setRec] = useState<any>(null); const [f, setF] = useState({ amount: '', method: 'upi', reference: '', paidOn: iso(new Date()), note: '' });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['outstanding'] }); qc.invalidateQueries({ queryKey: ['pays'] }); qc.invalidateQueries({ queryKey: ['dash'] }); };
  const open = (b: any) => { setRec(b); setF({ amount: String(b.balance), method: 'upi', reference: '', paidOn: iso(new Date()), note: '' }); };
  const save = () => run(async () => { await api('POST', `/admin/bookings/${rec.id}/payments`, { amount: Number(f.amount), method: f.method, reference: f.reference || undefined, paidOn: f.paidOn, note: f.note || undefined }); setRec(null); refresh(); });
  const totalDue = (out.data ?? []).reduce((a, x) => a + x.balance, 0);
  return <div className="stack"><h1>Payments</h1><Err e={err} />
    <Card title={`Outstanding balances${out.data ? ' · ' + inr(totalDue) : ''}`}>
      {out.isLoading ? <Loading /> : out.error ? <Err e={out.error} /> : !out.data?.length ? <Empty>Nothing outstanding.</Empty> : <div className="tablewrap"><table><thead><tr><th>Booking</th><th>Customer</th><th>Event</th><th className="r">Total</th><th className="r">Paid</th><th className="r">Balance</th><th></th></tr></thead><tbody>
        {out.data.map((b) => <tr key={b.id}><td><b>{b.booking_no}</b></td><td>{b.customer_name}<div className="muted small">{b.customer_phone}</div></td><td>{fmtDate(b.event_date)}</td><td className="r">{inr(b.total)}</td><td className="r">{inr(b.paid)}</td><td className="r"><b>{inr(b.balance)}</b></td>
          <td>{can('payments.manage') && <button className="btn primary" onClick={() => open(b)}>Record payment</button>}</td></tr>)}</tbody></table></div>}</Card>
    <Card title="Payment history">
      {pays.isLoading ? <Loading /> : pays.error ? <Err e={pays.error} /> : !pays.data?.length ? <Empty>No payments recorded yet.</Empty> : <div className="tablewrap"><table><thead><tr><th>Receipt</th><th>Date</th><th>Customer</th><th>Booking</th><th>Method</th><th className="r">Amount</th><th></th></tr></thead><tbody>
        {pays.data.map((p) => <tr key={p.id} style={p.status === 'void' ? { opacity: .55, textDecoration: 'line-through' } : undefined}><td><b>{p.receiptNo}</b></td><td>{fmtDate(p.paidOn)}</td><td>{p.customerName}</td><td>{p.bookingNo}</td><td>{methodLabel(p.method)}{p.reference ? <div className="muted small">{p.reference}</div> : null}</td><td className="r">{inr(p.amount)}</td>
          <td className="nowrap"><button className="btn ghost" onClick={() => run(() => openPdf(`/admin/payments/${p.id}/receipt`))}>Receipt</button>
            {can('payments.manage') && p.status === 'received' && <button className="btn ghost" onClick={() => run(async () => { const reason = await askPrompt('Reason for voiding this payment?', { title: 'Void payment', ok: 'Void payment' }); if (reason && reason.trim().length >= 3) { await api('POST', `/admin/payments/${p.id}/void`, { reason: reason.trim() }); refresh(); } })}>Void</button>}</td></tr>)}</tbody></table></div>}</Card>
    {rec && <Modal title={`Record payment · ${rec.booking_no}`} onClose={() => setRec(null)}>
      <div className="muted small">{rec.customer_name} · balance {inr(rec.balance)}</div><Err e={err} />
      <div className="form3"><Field l="Amount (₹)"><input type="number" min="1" step="0.01" max={rec.balance} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field l="Method"><select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{METHODS.map((m) => <option key={m} value={m}>{methodLabel(m)}</option>)}</select></Field>
        <Field l="Date received"><input type="date" max={iso(new Date())} value={f.paidOn} onChange={(e) => setF({ ...f, paidOn: e.target.value })} /></Field></div>
      <Field l="Reference (UPI ID, cheque no.)"><input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} maxLength={80} /></Field>
      <Field l="Note"><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={300} /></Field>
      <div className="row"><button className="btn primary" disabled={!(Number(f.amount) > 0)} onClick={save}>Save & issue receipt</button><button className="btn" onClick={() => setRec(null)}>Cancel</button></div></Modal>}
  </div>;
}
