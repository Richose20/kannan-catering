import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { api, get, inr, fmtDate, label, iso, upload, imgUrl } from '../api';
import { Card, Empty, Err, Field, Loading, Modal, useAct } from '../ui';
import { askConfirm } from '../dialog';

const CATS = ['rice', 'vegetables', 'grocery', 'oil', 'meat', 'seafood', 'staff_wages', 'transport', 'fuel', 'cooking', 'equipment_rental', 'other', 'ingredients', 'labour', 'rent', 'utilities', 'equipment', 'decoration'];
const MAIN = CATS.slice(0, 12); const PAY = ['cash', 'upi', 'bank_transfer', 'card', 'cheque', 'other'];
const blank = () => ({ category: 'rice', amount: '', spentOn: iso(new Date()), vendor: '', note: '', bookingId: '', paymentMethod: 'cash', receiptUrl: '' });
export default function Expenses() {
  const qc = useQueryClient(); const { err, run } = useAct(); const y = new Date().getFullYear();
  const [from, setFrom] = useState(`${y}-01-01`); const [to, setTo] = useState(`${y}-12-31`);
  const q = useQuery({ queryKey: ['exp', from, to], queryFn: () => get<any[]>(`/admin/expenses?from=${from}&to=${to}`) });
  const bks = useQuery({ queryKey: ['bks', ''], queryFn: () => get<any[]>('/admin/bookings') });
  const [sp] = useSearchParams(); const [m, setM] = useState<any>(sp.get('new') ? blank() : null); const [cat, setCat] = useState('');
  const rowsAll = (q.data ?? []).filter((e) => !cat || e.category === cat); const total = rowsAll.reduce((a, e) => a + Number(e.amount), 0);
  const byCat = CATS.map((c) => [c, (q.data ?? []).filter((e) => e.category === c).reduce((a, e) => a + Number(e.amount), 0)] as const).filter(([, v]) => v > 0);
  const save = () => run(async () => { const b = { category: m.category, amount: Number(m.amount), spentOn: m.spentOn, vendor: m.vendor || undefined, note: m.note || undefined, bookingId: m.bookingId ? Number(m.bookingId) : null, paymentMethod: m.paymentMethod || null, receiptUrl: m.receiptUrl || null };
    m.id ? await api('PATCH', `/admin/expenses/${m.id}`, b) : await api('POST', '/admin/expenses', b); setM(null); qc.invalidateQueries({ queryKey: ['exp'] }); });
  return <div className="stack"><div className="between"><h1>Expenses</h1><button className="btn primary" onClick={() => setM(blank())}>+ Add expense</button></div><Err e={err} />
    <div className="filters f3"><Field l="Category"><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{CATS.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></Field><Field l="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field><Field l="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field></div>
    <Card title={`Total ${inr(total)}`}><div className="row wrap">{byCat.length ? byCat.map(([c, v]) => <span key={c} className="badge b-confirmed">{label(c)} · {inr(v)}</span>) : <span className="muted">No expenses in this period.</span>}</div></Card>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : !rowsAll.length ? <Empty>No expenses recorded.</Empty> : <div className="tablewrap"><table><thead><tr><th>Date</th><th>Category</th><th>Vendor</th><th>Booking</th><th>Paid by</th><th>Note</th><th>Receipt</th><th className="r">Amount</th><th></th></tr></thead><tbody>
      {rowsAll.map((e) => <tr key={e.id}><td>{fmtDate(e.spentOn)}</td><td>{label(e.category)}</td><td>{e.vendor ?? '—'}</td><td>{bks.data?.find((b) => b.id === e.bookingId)?.bookingNo ?? 'General'}</td><td>{e.paymentMethod ? (e.paymentMethod === 'upi' ? 'UPI' : label(e.paymentMethod)) : '—'}</td><td>{e.note ?? ''}</td><td>{e.receiptUrl ? <a href={imgUrl(e.receiptUrl) ?? undefined} target="_blank" rel="noreferrer">View</a> : '—'}</td><td className="r">{inr(e.amount)}</td>
        <td className="nowrap"><button className="btn ghost" onClick={() => setM({ ...e, amount: String(e.amount), bookingId: e.bookingId ?? '', vendor: e.vendor ?? '', note: e.note ?? '', paymentMethod: e.paymentMethod ?? '', receiptUrl: e.receiptUrl ?? '' })}>Edit</button>
          <button className="btn ghost" onClick={() => run(async () => { if (await askConfirm('Delete this expense?', { ok: 'Delete', danger: true })) { await api('DELETE', `/admin/expenses/${e.id}`); qc.invalidateQueries({ queryKey: ['exp'] }); } })}>Delete</button></td></tr>)}</tbody></table></div>}
    {m && <Modal title={m.id ? 'Edit expense' : 'Add expense'} onClose={() => setM(null)}><Err e={err} />
      <div className="form3"><Field l="Category"><select value={m.category} onChange={(e) => setM({ ...m, category: e.target.value })}>{(CATS.includes(m.category) && !MAIN.includes(m.category) ? CATS : MAIN).map((c) => <option key={c} value={c}>{c === 'staff_wages' ? 'Staff wages' : c === 'cooking' ? 'Cooking expenses' : label(c)}</option>)}</select></Field>
        <Field l="Amount (₹)"><input type="number" min="0.01" step="0.01" value={m.amount} onChange={(e) => setM({ ...m, amount: e.target.value })} /></Field>
        <Field l="Date"><input type="date" value={m.spentOn} onChange={(e) => setM({ ...m, spentOn: e.target.value })} /></Field></div>
      <Field l="Linked booking (event expense = direct cost)"><select value={m.bookingId} onChange={(e) => setM({ ...m, bookingId: e.target.value })}><option value="">General business expense (operating)</option>{(bks.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.bookingNo} · {b.customerName} · {fmtDate(b.eventDate)}</option>)}</select></Field>
      <div className="form3"><Field l="Payment method"><select value={m.paymentMethod} onChange={(e) => setM({ ...m, paymentMethod: e.target.value })}><option value="">—</option>{PAY.map((p) => <option key={p} value={p}>{p === 'upi' ? 'UPI' : label(p)}</option>)}</select></Field>
        <Field l="Receipt (photo)"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) run(async () => { const u = await upload(f); setM((x: any) => ({ ...x, receiptUrl: u })); }); }} />{m.receiptUrl && <span className="small">Attached ✓ <button type="button" className="linkbtn" onClick={() => setM({ ...m, receiptUrl: '' })}>remove</button></span>}</Field></div>
      <Field l="Vendor"><input value={m.vendor} maxLength={100} onChange={(e) => setM({ ...m, vendor: e.target.value })} /></Field><Field l="Note"><input value={m.note} maxLength={300} onChange={(e) => setM({ ...m, note: e.target.value })} /></Field>
      <div className="row"><button className="btn primary" disabled={!(Number(m.amount) > 0)} onClick={save}>Save</button><button className="btn" onClick={() => setM(null)}>Cancel</button></div></Modal>}
  </div>;
}
