import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../store/auth';
import { SLOTS, T, FONT, fmtDate, get, inr, label, openPdf, send, useAct } from '../kit';
import { AlertBox, Badge, B, Between, Btn, Card, DL, DateInput, Empty, Err, Field, FoodDot, H1, H4, Input, LinkTx, Loading, Muted, Row, Select, Sheet, Ta, Tx, askConfirm, askPrompt } from '../ui';
import { AdminPage, useCan, useGo } from '../Shell';
import { Text } from 'react-native';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
type QF = { pricingMode: string; rate: number; guests: number; additionalCharges: { description: string; amount: number }[]; serviceType: string; serviceValue: number; discountType: string; discountValue: number; advanceType: string; advanceValue: number; notes: string; terms: string; validUntil: string };
function calc(q: QF) {
  const menuAmount = r2(q.pricingMode === 'per_plate' || q.pricingMode === 'per_guest' ? q.rate * q.guests : q.rate);
  const additionalTotal = r2(q.additionalCharges.reduce((s, c) => s + (c.amount || 0), 0)); const subtotal = r2(menuAmount + additionalTotal);
  const serviceAmount = r2(q.serviceType === 'percent' ? (subtotal * q.serviceValue) / 100 : q.serviceValue);
  const discountAmount = Math.min(subtotal + serviceAmount, r2(q.discountType === 'percent' ? (subtotal * q.discountValue) / 100 : q.discountValue));
  const grandTotal = r2(subtotal + serviceAmount - discountAmount);
  const advanceAmount = Math.min(grandTotal, r2(q.advanceType === 'percent' ? (grandTotal * q.advanceValue) / 100 : q.advanceValue));
  return { menuAmount, additionalTotal, subtotal, serviceAmount, discountAmount, grandTotal, advanceAmount, balanceAmount: r2(grandTotal - advanceAmount) };
}
const fromVer = (v: any): QF => ({ pricingMode: v.pricingMode, rate: Number(v.rate), guests: v.guests, additionalCharges: (v.additionalCharges ?? []).map((c: any) => ({ description: c.description, amount: Number(c.amount) })),
  serviceType: v.serviceType, serviceValue: Number(v.serviceValue), discountType: v.discountType, discountValue: Number(v.discountValue), advanceType: v.advanceType, advanceValue: Number(v.advanceValue), notes: v.notes ?? '', terms: v.terms ?? '', validUntil: v.validUntil ?? '' });
const num = (s: string) => (s === '' ? 0 : Number(s) || 0);
const NumIn = ({ v, on, dis }: { v: number; on: (n: number) => void; dis: boolean }) => { const [t, setT] = useState(String(v)); useEffect(() => { if (num(t) !== v) setT(String(v)); }, [v]); return <Input editable={!dis} keyboardType="decimal-pad" value={t} onChangeText={(x) => { setT(x); on(num(x)); }} />; };

function QuoteEditor({ quote, onChange }: { quote: any; onChange: () => void }) {
  const cur = quote.versions.find((v: any) => v.version === quote.currentVersion); const draft = cur.status === 'draft';
  const [f, setF] = useState<QF>(fromVer(cur)); const { busy, err, run } = useAct(); const [msg, setMsg] = useState('');
  useEffect(() => setF(fromVer(cur)), [cur.id, cur.status]);
  const c = useMemo(() => calc(f), [f]); const set = (k: keyof QF, v: any) => setF((p) => ({ ...p, [k]: v }));
  const body = () => ({ ...f, validUntil: f.validUntil || null, notes: f.notes || undefined, terms: f.terms || undefined });
  const dis = !draft;
  const pctBad = ([[f.serviceType, f.serviceValue], [f.discountType, f.discountValue], [f.advanceType, f.advanceValue]] as const).some(([t, v]) => t === 'percent' && v > 100);
  const TP = ({ k, vk, l }: { k: 'serviceType' | 'discountType' | 'advanceType'; vk: 'serviceValue' | 'discountValue' | 'advanceValue'; l: string }) =>
    <Field l={l}><Row><View style={{ width: 70 }}><Select disabled={dis} value={f[k]} options={[['percent', '%'], ['fixed', '₹']]} onChange={(v) => set(k, v)} /></View><View style={{ flex: 1 }}><NumIn dis={dis} v={f[vk]} on={(n) => set(vk, n)} /></View></Row></Field>;
  const line = (l: string, v: string, strong = false) => <Between key={l}><Tx s={strong ? 15 : 13} style={strong ? { fontFamily: FONT.bold, color: T.g1 } : undefined}>{l}</Tx><Tx s={strong ? 15 : 13} style={strong ? { fontFamily: FONT.bold, color: T.g1 } : undefined}>{v}</Tx></Between>;
  const pdf = (v: number) => run(() => openPdf(`/admin/quotations/${quote.id}/pdf?version=${v}`));
  return <Card title={<Row wrap style={{ flexShrink: 1 }}><B s={16} style={{ color: T.g1 }}>Quotation {quote.quoteNo} · v{quote.currentVersion}</B><Badge s={cur.status} /></Row>} actions={<Btn small kind="ghost" title="PDF" onPress={() => pdf(cur.version)} />}>
    {cur.status !== 'draft' && <SharePanel quoteId={quote.id} />}
    <Err e={err} />{!!msg && <AlertBox kind="ok">{msg}</AlertBox>}
    {!draft && <AlertBox kind="info"><Tx s={13} style={{ color: '#5C4B12' }}>Version {cur.version} is {label(cur.status).toLowerCase()} and frozen. {cur.status === 'changes_requested' || cur.status === 'sent' ? 'Create a revision to change it.' : ''}{cur.customerNote ? `\nCustomer note: ${cur.customerNote}` : ''}</Tx></AlertBox>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <Field l="Pricing mode"><Select disabled={dis} value={f.pricingMode} onChange={(v) => set('pricingMode', v)} options={[['per_plate', 'Per plate'], ['per_guest', 'Per guest'], ['fixed_package', 'Fixed package'], ['custom', 'Custom menu']]} /></Field>
      <Field l={f.pricingMode === 'per_plate' || f.pricingMode === 'per_guest' ? 'Rate (₹)' : 'Amount (₹)'}><NumIn dis={dis} v={f.rate} on={(n) => set('rate', n)} /></Field>
      <Field l="Guests"><NumIn dis={dis} v={f.guests} on={(n) => set('guests', n)} /></Field>
      <TP k="serviceType" vk="serviceValue" l="Service charge" /><TP k="discountType" vk="discountValue" l="Discount" /><TP k="advanceType" vk="advanceValue" l="Advance" />
      <Field l="Valid until"><DateInput disabled={dis} value={f.validUntil} onChange={(v) => set('validUntil', v)} allowClear /></Field>
    </View>
    <H4>Additional charges</H4>
    {f.additionalCharges.map((a, i) => <Row key={i}><View style={{ flex: 2 }}><Input editable={!dis} placeholder="Description" value={a.description} onChangeText={(t) => set('additionalCharges', f.additionalCharges.map((x, j) => j === i ? { ...x, description: t } : x))} /></View>
      <View style={{ flex: 1 }}><NumIn dis={dis} v={a.amount} on={(n) => set('additionalCharges', f.additionalCharges.map((x, j) => j === i ? { ...x, amount: n } : x))} /></View>
      {!dis && <Btn small kind="ghost" title="Remove" onPress={() => set('additionalCharges', f.additionalCharges.filter((_, j) => j !== i))} />}</Row>)}
    {!dis && <Btn kind="ghost" title="+ Add charge" onPress={() => set('additionalCharges', [...f.additionalCharges, { description: '', amount: 0 }])} />}
    <Field l="Notes (shown on quotation)"><Input editable={!dis} multiline value={f.notes} onChangeText={(t) => set('notes', t)} /></Field>
    <Field l="Terms"><Input editable={!dis} multiline value={f.terms} onChangeText={(t) => set('terms', t)} /></Field>
    <View style={{ backgroundColor: T.kpi, borderRadius: 14, padding: 12, gap: 4 }}>{line('Menu', inr(c.menuAmount))}{line('Additional', inr(c.additionalTotal))}{line('Subtotal', inr(c.subtotal))}{line('Service charge', inr(c.serviceAmount))}{line('Discount', '− ' + inr(c.discountAmount))}{line('Grand total', inr(c.grandTotal), true)}{line('Advance', inr(c.advanceAmount))}{line('Balance', inr(c.balanceAmount))}</View>
    {pctBad && <AlertBox kind="err">Percentages cannot exceed 100.</AlertBox>}
    <Row wrap>
      {draft && <><Btn title="Save draft" disabled={busy || pctBad} onPress={() => run(async () => { await send('PUT', `/admin/quotations/${quote.id}/draft`, body()); setMsg('Draft saved.'); onChange(); })} />
        <Btn kind="primary" title="Save & send to customer" disabled={busy || pctBad || c.grandTotal <= 0} onPress={() => run(async () => { if (!(await askConfirm('Send this quotation to the customer? It will be frozen.', { title: 'Send quotation', ok: 'Send quotation' }))) return; await send('PUT', `/admin/quotations/${quote.id}/draft`, body()); await send('POST', `/admin/quotations/${quote.id}/send`); setMsg('Quotation sent to customer.'); onChange(); })} /></>}
      {(cur.status === 'sent' || cur.status === 'changes_requested') && <Btn kind="primary" title="Create revision" disabled={busy} onPress={() => run(async () => { await send('POST', `/admin/quotations/${quote.id}/revise`); setMsg('New draft version created.'); onChange(); })} />}
    </Row>
    <H4>Version history</H4>
    {quote.versions.map((v: any) => <View key={v.id} style={{ borderTopWidth: 1, borderColor: T.line, paddingVertical: 8, gap: 3 }}>
      <Between><Row><B>v{v.version}</B><Badge s={v.status} /></Row><B>{inr(v.grandTotal)}</B></Between>
      <Between><Muted>Sent {fmtDate(v.sentAt)} · {v.customerNote ?? (v.respondedAt ? fmtDate(v.respondedAt) : '—')}</Muted><LinkTx title="PDF" onPress={() => pdf(v.version)} /></Between></View>)}
  </Card>;
}

function SharePanel({ quoteId }: { quoteId: number }) {
  const { err, run } = useAct(); const [note, setNote] = useState(''); const [to, setTo] = useState('');
  const s = useQuery({ queryKey: ['qshare', quoteId], queryFn: () => get<any>(`/admin/quotations/${quoteId}/share`), staleTime: 60_000 });
  if (s.isLoading || s.error || !s.data) return null; const d = s.data;
  return <View style={{ backgroundColor: 'rgba(37,211,102,0.08)', borderRadius: 14, padding: 12, gap: 8 }} accessibilityLabel="Send quotation">
    <B s={13} style={{ color: T.g1 }}>Send the PDF</B>
    <Row wrap><Btn small kind="wa" title="WhatsApp" onPress={() => Linking.openURL(d.whatsapp)} />
      <Btn small title="E-mail PDF" onPress={() => run(async () => { const r = await send<any>('POST', `/admin/quotations/${quoteId}/email`, to ? { to } : {}); setNote(`E-mail with the PDF sent to ${r.to}.`); })} />
      <Btn small kind="ghost" title="SMS" onPress={() => Linking.openURL(d.sms)} />
      <Btn small kind="ghost" title="Copy link" onPress={async () => { try { await Clipboard.setStringAsync(d.message); setNote('Message and PDF link copied.'); } catch { setNote(d.url); } }} />
      <Btn small kind="ghost" title="Share link" onPress={() => { void Share.share({ message: d.message }); }} /></Row>
    {!d.email && <Input placeholder="Customer e-mail" keyboardType="email-address" autoCapitalize="none" value={to} onChangeText={setTo} />}
    {!!note && <Tx s={12} style={{ color: T.g3 }}>{note}</Tx>}<Err e={err} />
    {!d.emailConfigured && <Muted>E-mail needs SMTP set up on the server; WhatsApp, SMS and the link work now. The customer also gets the PDF in the app.</Muted>}
  </View>;
}

function ConfirmModal({ r, onClose, onDone }: { r: any; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState<string>(String(r.eventDate).slice(0, 10)); const [slot, setSlot] = useState<string>(r.suggestedSlot ?? 'morning'); const { busy, err, run } = useAct();
  const av = useQuery({ queryKey: ['avail', date], queryFn: () => get<any[]>('/admin/availability?date=' + date) });
  const sel = av.data?.find((s) => s.slot === slot);
  return <Sheet title="Confirm booking" onClose={onClose}>
    <Field l="Event date"><DateInput value={date} onChange={setDate} /></Field>
    <Row>{SLOTS.map((s) => { const a = av.data?.find((x) => x.slot === s); const on = slot === s; return <Pressable key={s} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: !a?.available }} disabled={!a?.available} onPress={() => setSlot(s)}
      style={{ flex: 1, padding: 10, borderRadius: 14, borderWidth: 1.5, borderColor: on ? T.g2 : T.line, backgroundColor: on ? 'rgba(31,107,60,0.1)' : '#fff', opacity: a?.available ? 1 : 0.5, gap: 2 }}>
      <B s={13}>{label(s)}</B><Muted s={11}>{a ? `${a.startTime}–${a.endTime}` : ''}</Muted><Muted s={11}>{a ? (a.available ? 'Available' : a.reason) : '…'}</Muted></Pressable>; })}</Row>
    {r.suggestedSlot && <Muted>Customer asked for: {label(r.suggestedSlot)} ({r.eventTime})</Muted>}
    <Err e={err} /><Row><Btn title="Cancel" onPress={onClose} style={{ flex: 1 }} />
      <Btn kind="primary" style={{ flex: 1 }} title={busy ? 'Confirming…' : 'Confirm booking'} disabled={busy || !sel?.available} onPress={async () => { if (await run(() => send('POST', `/admin/requests/${r.id}/confirm`, { slot, eventDate: date }))) onDone(); }} /></Row>
  </Sheet>;
}

export default function RequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(); const qc = useQueryClient(); const can = useCan(); const go = useGo(); useAuth();
  const q = useQuery({ queryKey: ['req', id], queryFn: () => get(`/admin/requests/${id}`) });
  const [notes, setNotes] = useState<string | null>(null); const [confirm, setConfirm] = useState(false); const { busy, err, run } = useAct(); const [msg, setMsg] = useState('');
  const [editItems, setEditItems] = useState<any[] | null>(null); const [pick, setPick] = useState('');
  const dishes = useQuery({ queryKey: ['dishes-all'], queryFn: () => get<any[]>('/admin/menu/dishes'), enabled: editItems !== null });
  const reload = () => { qc.invalidateQueries({ queryKey: ['req', id] }); qc.invalidateQueries({ queryKey: ['reqs'] }); qc.invalidateQueries({ queryKey: ['bi'] }); qc.invalidateQueries({ queryKey: ['bell'] }); };
  if (q.isLoading) return <AdminPage perm="requests.view"><Loading /><Loading /></AdminPage>;
  if (q.error) return <AdminPage perm="requests.view"><Err e={q.error} /><Btn title="Retry" onPress={() => q.refetch()} /></AdminPage>;
  const r = q.data; const closed = ['confirmed', 'completed', 'cancelled'].includes(r.status); const manage = can('requests.manage'), quotes = can('quotes.manage');
  return <AdminPage perm="requests.view" form onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
    <View><LinkTx title="← Requests" onPress={() => go('/requests')} /><Row wrap style={{ marginTop: 4 }}><H1>{r.requestNo}</H1><Badge s={r.status} /></Row></View>
    <Row wrap>{manage && !closed && <Btn kind="ghost" title="Cancel request" disabled={busy} onPress={async () => { const reason = await askPrompt('Reason for cancelling this request?', { title: 'Cancel request', ok: 'Cancel request' }); if (reason) run(async () => { await send('PATCH', `/admin/requests/${r.id}`, { status: 'cancelled', cancelReason: reason }); reload(); }); }} />}
      {can('bookings.manage') && r.status === 'quote_approved' && <Btn kind="primary" title="Confirm booking…" onPress={() => setConfirm(true)} />}</Row>
    <Err e={err} />{!!msg && <AlertBox kind="ok">{msg}</AlertBox>}
    {r.booking && <AlertBox kind="ok">{`Booking ${r.booking.bookingNo}: ${fmtDate(r.booking.eventDate)} · ${label(r.booking.slot)} · ${label(r.booking.status)}${r.booking.cancelledReason ? ` (${r.booking.cancelledReason})` : ''}`}</AlertBox>}
    <Card title="Customer"><DL rows={[['Name', r.customerName], ['Mobile', <Pressable key="m" onPress={() => Linking.openURL(`tel:${r.customerPhone}`)}><Text style={{ fontFamily: FONT.bold, color: T.g3 }}>{r.customerPhone}</Text></Pressable>], ['Email', r.customerEmail || '—'], ['Address', r.customerAddress || '—']]} /></Card>
    <Card title="Event"><DL rows={[['Function', label(r.functionType)], ['Date', `${fmtDate(r.eventDate)} · ${r.eventTime}`], ['Venue', `${r.venueName}, ${r.venueAddress}`], ['Guests', `${r.guestCount} · ${label(r.foodPref)}`],
      ['Estimate', <View key="e"><Tx s={13.5}>{r.estimatedTotal != null ? inr(r.estimatedTotal) : '—'}</Tx>{r.estimateNote ? <Muted>{r.estimateNote}</Muted> : null}</View>], ...(r.specialInstructions ? [['Instructions', r.specialInstructions] as [string, string]] : [])]} /></Card>
    <Card title={<Row style={{ flexShrink: 1 }}><B s={17} style={{ color: T.g1 }}>Menu</B>{r.package && <Ta bold s={14} style={{ color: T.g1 }}> · {r.package.nameTa}</Ta>}</Row>}
      actions={manage && !closed && editItems === null ? <Btn small kind="ghost" title="Edit dishes" onPress={() => setEditItems(r.items.map((i: any) => ({ dishId: i.dishId, nameTa: i.nameTa, quantity: i.quantity, isExtra: i.isExtra })))} /> : undefined}>
      {editItems === null ? (r.items.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{r.items.map((i: any) => <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: T.kpi, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}><FoodDot t={i.foodType} /><Ta s={12.5}>{i.nameTa}{i.quantity > 1 ? ` × ${i.quantity}` : ''}{i.isExtra ? ' (extra)' : ''}</Ta></View>)}</View> : <Empty>No individual dishes — package menu applies.</Empty>) : <>
        {editItems.map((i, k) => <Row key={i.dishId}><Ta s={13} style={{ flex: 1 }}>{i.nameTa}</Ta><View style={{ width: 70 }}><Input keyboardType="number-pad" value={String(i.quantity)} onChangeText={(t) => setEditItems(editItems.map((x, j) => j === k ? { ...x, quantity: Math.max(1, Number(t) || 1) } : x))} /></View><Btn small kind="ghost" title="Remove" onPress={() => setEditItems(editItems.filter((_, j) => j !== k))} /></Row>)}
        <Row><View style={{ flex: 1 }}><Select ta title="Add a dish" placeholder="Add a dish…" value={pick} onChange={setPick} options={(dishes.data ?? []).filter((d) => d.active && !editItems.some((i) => i.dishId === d.id)).map((d) => [String(d.id), d.nameTa])} /></View>
          <Btn kind="ghost" title="Add" disabled={!pick} onPress={() => { const d = dishes.data!.find((x) => x.id === Number(pick))!; setEditItems([...editItems, { dishId: d.id, nameTa: d.nameTa, quantity: 1, isExtra: true }]); setPick(''); }} /></Row>
        <Row><Btn title="Cancel" onPress={() => setEditItems(null)} /><Btn kind="primary" title="Save menu" disabled={busy} onPress={() => run(async () => { await send('PUT', `/admin/requests/${r.id}/items`, { items: editItems.map(({ dishId, quantity, isExtra }) => ({ dishId, quantity, isExtra })) }); setEditItems(null); setMsg('Menu updated. New quotation versions will use this menu.'); reload(); })} /></Row></>}
    </Card>
    <Card title="Internal notes (never shown to customer)"><Input multiline editable={manage} value={notes ?? r.internalNotes ?? ''} onChangeText={setNotes} />
      {manage && notes !== null && <Btn title="Save notes" disabled={busy} onPress={() => run(async () => { await send('PATCH', `/admin/requests/${r.id}`, { internalNotes: notes }); setNotes(null); reload(); })} />}</Card>
    {quotes && (r.quotation ? <QuoteEditor key={r.quotation.id} quote={r.quotation} onChange={reload} /> : !closed ? <Card title="Quotation"><Tx>No quotation yet. A draft is prefilled from the request and package.</Tx>
      <Btn kind="primary" title="Create quotation" disabled={busy} onPress={() => run(async () => { await send('POST', `/admin/requests/${r.id}/quotation`); reload(); })} /></Card> : null)}
    <Card title="Status history">{r.history.length ? r.history.map((h: any) => <View key={h.id} style={{ borderLeftWidth: 2, borderColor: T.gold, paddingLeft: 10, paddingVertical: 4, gap: 2 }}><Row wrap><Badge s={h.status} /><Muted>{new Date(h.createdAt).toLocaleString('en-IN')}</Muted></Row>{h.note ? <Tx s={12.5}>{h.note}</Tx> : null}</View>) : <Empty>No history.</Empty>}</Card>
    {confirm && <ConfirmModal r={r} onClose={() => setConfirm(false)} onDone={() => { setConfirm(false); setMsg('Booking confirmed.'); reload(); }} />}
  </AdminPage>;
}
