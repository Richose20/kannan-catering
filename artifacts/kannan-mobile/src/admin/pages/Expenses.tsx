import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fmtDate, get, imgUrl, inr, iso, label, send, useAct } from '../kit';
import { B, Between, Btn, Card, DateInput, Empty, Err, Field, H1, Input, LinkTx, Loading, Muted, Rec, Row, Select, Sheet, askConfirm, PhotoField } from '../ui';
import { AdminPage } from '../Shell';

const CATS = ['rice', 'vegetables', 'grocery', 'oil', 'meat', 'seafood', 'staff_wages', 'transport', 'fuel', 'cooking', 'equipment_rental', 'other', 'ingredients', 'labour', 'rent', 'utilities', 'equipment', 'decoration'];
const MAIN = CATS.slice(0, 12); const PAY = ['cash', 'upi', 'bank_transfer', 'card', 'cheque', 'other'];
const catL = (c: string) => c === 'staff_wages' ? 'Staff wages' : c === 'cooking' ? 'Cooking expenses' : label(c);
const blank = () => ({ category: 'rice', amount: '', spentOn: iso(new Date()), vendor: '', note: '', bookingId: '', paymentMethod: 'cash', receiptUrl: '' });
export default function Expenses() {
  const qc = useQueryClient(); const { err, run } = useAct(); const y = new Date().getFullYear();
  const [from, setFrom] = useState(`${y}-01-01`); const [to, setTo] = useState(`${y}-12-31`);
  const q = useQuery({ queryKey: ['exp', from, to], queryFn: () => get<any[]>(`/admin/expenses?from=${from}&to=${to}`) });
  const bks = useQuery({ queryKey: ['bks'], queryFn: () => get<any[]>('/admin/bookings') });
  const sp = useLocalSearchParams<{ new?: string }>(); const [m, setM] = useState<any>(sp.new ? blank() : null); const [cat, setCat] = useState('');
  const rowsAll = (q.data ?? []).filter((e) => !cat || e.category === cat); const total = rowsAll.reduce((a, e) => a + Number(e.amount), 0);
  const byCat = CATS.map((c) => [c, (q.data ?? []).filter((e) => e.category === c).reduce((a, e) => a + Number(e.amount), 0)] as const).filter(([, v]) => v > 0);
  const save = () => run(async () => { const b = { category: m.category, amount: Number(m.amount), spentOn: m.spentOn, vendor: m.vendor || undefined, note: m.note || undefined, bookingId: m.bookingId ? Number(m.bookingId) : null, paymentMethod: m.paymentMethod || null, receiptUrl: m.receiptUrl || null };
    if (m.id) await send('PATCH', `/admin/expenses/${m.id}`, b); else await send('POST', '/admin/expenses', b); setM(null); qc.invalidateQueries({ queryKey: ['exp'] }); });
  return <AdminPage perm="expenses.manage" onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
    <Between><H1>Expenses</H1><Btn kind="primary" title="+ Add expense" onPress={() => setM(blank())} /></Between><Err e={err} />
    <Field l="Category"><Select value={cat} onChange={setCat} options={[['', 'All categories'], ...CATS.map((c) => [c, label(c)] as [string, string])]} /></Field>
    <Row><Field l="From"><DateInput value={from} onChange={setFrom} /></Field><Field l="To"><DateInput value={to} onChange={setTo} /></Field></Row>
    <Card title={`Total ${inr(total)}`}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{byCat.length ? byCat.map(([c, v]) => <View key={c} style={{ backgroundColor: '#145A32', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}><Muted s={11.5} style={{ color: '#fff' }}>{label(c)} · {inr(v)}</Muted></View>) : <Muted>No expenses in this period.</Muted>}</View></Card>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : !rowsAll.length ? <Empty>No expenses recorded.</Empty> : rowsAll.map((e) => <Rec key={e.id}>
      <Between><B>{label(e.category)}</B><B>{inr(e.amount)}</B></Between>
      <Muted>{fmtDate(e.spentOn)} · {e.vendor ?? '—'} · {bks.data?.find((b) => b.id === e.bookingId)?.bookingNo ?? 'General'}</Muted>
      <Muted>Paid by {e.paymentMethod ? (e.paymentMethod === 'upi' ? 'UPI' : label(e.paymentMethod)) : '—'}{e.note ? ` · ${e.note}` : ''}</Muted>
      <Row>{e.receiptUrl && <LinkTx title="View receipt" onPress={() => Linking.openURL(imgUrl(e.receiptUrl)!)} />}
        <Btn small kind="ghost" title="Edit" onPress={() => setM({ ...e, amount: String(e.amount), bookingId: e.bookingId ? String(e.bookingId) : '', vendor: e.vendor ?? '', note: e.note ?? '', paymentMethod: e.paymentMethod ?? '', receiptUrl: e.receiptUrl ?? '' })} />
        <Btn small kind="danger" title="Delete" onPress={() => run(async () => { if (await askConfirm('Delete this expense?', { ok: 'Delete', danger: true })) { await send('DELETE', `/admin/expenses/${e.id}`); qc.invalidateQueries({ queryKey: ['exp'] }); } })} /></Row></Rec>)}
    {m && <Sheet title={m.id ? 'Edit expense' : 'Add expense'} onClose={() => setM(null)}><Err e={err} />
      <Field l="Category"><Select value={m.category} onChange={(x) => setM({ ...m, category: x })} options={(CATS.includes(m.category) && !MAIN.includes(m.category) ? CATS : MAIN).map((c) => [c, catL(c)])} /></Field>
      <Field l="Amount (₹)"><Input keyboardType="decimal-pad" value={m.amount} onChangeText={(x) => setM({ ...m, amount: x })} /></Field>
      <Field l="Date"><DateInput value={m.spentOn} onChange={(x) => setM({ ...m, spentOn: x })} /></Field>
      <Field l="Linked booking (event expense = direct cost)"><Select value={String(m.bookingId ?? '')} onChange={(x) => setM({ ...m, bookingId: x })} options={[['', 'General business expense (operating)'], ...(bks.data ?? []).map((b) => [String(b.id), `${b.bookingNo} · ${b.customerName} · ${fmtDate(b.eventDate)}`] as [string, string])]} /></Field>
      <Field l="Payment method"><Select value={m.paymentMethod} onChange={(x) => setM({ ...m, paymentMethod: x })} options={[['', '—'], ...PAY.map((p) => [p, p === 'upi' ? 'UPI' : label(p)] as [string, string])]} /></Field>
      <PhotoField l="Receipt (photo)" value={m.receiptUrl || null} onChange={(u) => setM((p: any) => ({ ...p, receiptUrl: u ?? '' }))} />
      <Field l="Vendor"><Input value={m.vendor} maxLength={100} onChangeText={(x) => setM({ ...m, vendor: x })} /></Field>
      <Field l="Note"><Input value={m.note} maxLength={300} onChangeText={(x) => setM({ ...m, note: x })} /></Field>
      <Row><Btn kind="primary" title="Save" disabled={!(Number(m.amount) > 0)} onPress={save} /><Btn title="Cancel" onPress={() => setM(null)} /></Row></Sheet>}
  </AdminPage>;
}
