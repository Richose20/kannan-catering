import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get, openPdf, inr, fmtDate, label } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, Empty, Err, Field, Loading, Modal, SLOTS, useAct } from '../ui';
import { askConfirm, askPrompt } from '../dialog';

// Mirrors backend/src/lib/quoteCalc.ts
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

function QuoteEditor({ quote, onChange }: { quote: any; onChange: () => void }) {
  const cur = quote.versions.find((v: any) => v.version === quote.currentVersion); const draft = cur.status === 'draft';
  const [f, setF] = useState<QF>(fromVer(cur)); const { busy, err, run } = useAct(); const [msg, setMsg] = useState('');
  useEffect(() => setF(fromVer(cur)), [cur.id, cur.status]);
  const c = useMemo(() => calc(f), [f]); const set = (k: keyof QF, v: any) => setF((p) => ({ ...p, [k]: v })); const n = (s: string) => (s === '' ? 0 : Number(s));
  const body = () => ({ ...f, validUntil: f.validUntil || null, notes: f.notes || undefined, terms: f.terms || undefined });
  const dis = !draft;
  const pctBad = [['service', f.serviceType, f.serviceValue], ['discount', f.discountType, f.discountValue], ['advance', f.advanceType, f.advanceValue]].some(([, t, v]) => t === 'percent' && (v as number) > 100);
  const row = (l: string, v: string, strong = false) => <div className={`between ${strong ? 'strong' : ''}`}><span>{l}</span><span>{v}</span></div>;
  const TP = ({ k, vk, l }: { k: 'serviceType' | 'discountType' | 'advanceType'; vk: 'serviceValue' | 'discountValue' | 'advanceValue'; l: string }) =>
    <Field l={l}><div className="inline"><select disabled={dis} value={f[k]} onChange={(e) => set(k, e.target.value)}><option value="percent">%</option><option value="fixed">₹</option></select><input disabled={dis} type="number" min={0} step="any" value={f[vk]} onChange={(e) => set(vk, n(e.target.value))} /></div></Field>;
  return <Card title={<>Quotation {quote.quoteNo} · v{quote.currentVersion} <Badge s={cur.status} /></>} actions={<>
    <button className="btn ghost" onClick={() => run(() => openPdf(`/admin/quotations/${quote.id}/pdf?version=${cur.version}`))}>PDF</button></>}>
    {cur.status !== 'draft' && <SharePanel quoteId={quote.id} />}
    <Err e={err} />{msg && <div className="alert ok">{msg}</div>}
    {!draft && <div className="alert info">Version {cur.version} is {label(cur.status).toLowerCase()} and frozen. {cur.status === 'changes_requested' || cur.status === 'sent' ? 'Create a revision to change it.' : ''}{cur.customerNote && <><br /><b>Customer note:</b> {cur.customerNote}</>}</div>}
    <div className="form3">
      <Field l="Pricing mode"><select disabled={dis} value={f.pricingMode} onChange={(e) => set('pricingMode', e.target.value)}><option value="per_plate">Per plate</option><option value="per_guest">Per guest</option><option value="fixed_package">Fixed package</option><option value="custom">Custom menu</option></select></Field>
      <Field l={f.pricingMode === 'per_plate' || f.pricingMode === 'per_guest' ? 'Rate (₹)' : 'Amount (₹)'}><input disabled={dis} type="number" min={0} step="any" value={f.rate} onChange={(e) => set('rate', n(e.target.value))} /></Field>
      <Field l="Guests"><input disabled={dis} type="number" min={1} value={f.guests} onChange={(e) => set('guests', n(e.target.value))} /></Field>
      <TP k="serviceType" vk="serviceValue" l="Service charge" /><TP k="discountType" vk="discountValue" l="Discount" /><TP k="advanceType" vk="advanceValue" l="Advance" />
      <Field l="Valid until"><input disabled={dis} type="date" value={f.validUntil} onChange={(e) => set('validUntil', e.target.value)} /></Field>
    </div>
    <h4>Additional charges</h4>
    {f.additionalCharges.map((a, i) => <div className="inline" key={i}><input disabled={dis} placeholder="Description" value={a.description} onChange={(e) => set('additionalCharges', f.additionalCharges.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} />
      <input disabled={dis} type="number" min={0} step="any" style={{ maxWidth: 140 }} value={a.amount} onChange={(e) => set('additionalCharges', f.additionalCharges.map((x, j) => j === i ? { ...x, amount: n(e.target.value) } : x))} />
      {!dis && <button className="btn ghost" onClick={() => set('additionalCharges', f.additionalCharges.filter((_, j) => j !== i))}>Remove</button>}</div>)}
    {!dis && <button className="btn ghost" onClick={() => set('additionalCharges', [...f.additionalCharges, { description: '', amount: 0 }])}>+ Add charge</button>}
    <div className="grid2"><Field l="Notes (shown on quotation)"><textarea disabled={dis} rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field><Field l="Terms"><textarea disabled={dis} rows={3} value={f.terms} onChange={(e) => set('terms', e.target.value)} /></Field></div>
    <div className="totals">{row('Menu', inr(c.menuAmount))}{row('Additional', inr(c.additionalTotal))}{row('Subtotal', inr(c.subtotal))}{row('Service charge', inr(c.serviceAmount))}{row('Discount', '− ' + inr(c.discountAmount))}{row('Grand total', inr(c.grandTotal), true)}{row('Advance', inr(c.advanceAmount))}{row('Balance', inr(c.balanceAmount))}</div>
    {pctBad && <div className="alert err">Percentages cannot exceed 100.</div>}
    <div className="row wrap">
      {draft && <><button className="btn" disabled={busy || pctBad} onClick={() => run(async () => { await api('PUT', `/admin/quotations/${quote.id}/draft`, body()); setMsg('Draft saved.'); onChange(); })}>Save draft</button>
        <button className="btn primary" disabled={busy || pctBad || c.grandTotal <= 0} onClick={() => run(async () => { if (!(await askConfirm('Send this quotation to the customer? It will be frozen.', { title: 'Send quotation', ok: 'Send quotation' }))) return; await api('PUT', `/admin/quotations/${quote.id}/draft`, body()); await api('POST', `/admin/quotations/${quote.id}/send`); setMsg('Quotation sent to customer.'); onChange(); })}>Save & send to customer</button></>}
      {(cur.status === 'sent' || cur.status === 'changes_requested') && <button className="btn primary" disabled={busy} onClick={() => run(async () => { await api('POST', `/admin/quotations/${quote.id}/revise`); setMsg('New draft version created.'); onChange(); })}>Create revision</button>}
    </div>
    <h4>Version history</h4>
    <div className="tablewrap"><table><thead><tr><th>Version</th><th>Status</th><th className="r">Grand total</th><th>Sent</th><th>Response</th><th></th></tr></thead><tbody>{quote.versions.map((v: any) => <tr key={v.id}><td>v{v.version}</td><td><Badge s={v.status} /></td><td className="r">{inr(v.grandTotal)}</td><td>{fmtDate(v.sentAt)}</td><td>{v.customerNote ?? (v.respondedAt ? fmtDate(v.respondedAt) : '—')}</td><td><button className="btn ghost" onClick={() => run(() => openPdf(`/admin/quotations/${quote.id}/pdf?version=${v.version}`))}>PDF</button></td></tr>)}</tbody></table></div>
  </Card>;
}

function ConfirmModal({ r, onClose, onDone }: { r: any; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState<string>(String(r.eventDate).slice(0, 10)); const [slot, setSlot] = useState<string>(r.suggestedSlot ?? 'morning'); const { busy, err, run } = useAct();
  const av = useQuery({ queryKey: ['avail', date], queryFn: () => get<any[]>('/admin/availability?date=' + date) });
  const sel = av.data?.find((s) => s.slot === slot);
  return <Modal title="Confirm booking" onClose={onClose}>
    <Field l="Event date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
    <div className="slots">{SLOTS.map((s) => { const a = av.data?.find((x) => x.slot === s); return <button key={s} className={`slot ${slot === s ? 'on' : ''}`} disabled={!a?.available} onClick={() => setSlot(s)}><b>{label(s)}</b><span className="small">{a ? `${a.startTime}–${a.endTime}` : ''}</span><span className="small">{a ? (a.available ? 'Available' : a.reason) : '…'}</span></button>; })}</div>
    {r.suggestedSlot && <p className="muted small">Customer asked for: {label(r.suggestedSlot)} ({r.eventTime})</p>}
    <Err e={err} /><div className="row"><button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={busy || !sel?.available} onClick={async () => { if (await run(() => api('POST', `/admin/requests/${r.id}/confirm`, { slot, eventDate: date }))) onDone(); }}>{busy ? 'Confirming…' : 'Confirm booking'}</button></div>
  </Modal>;
}

export default function RequestDetail() {
  const { id } = useParams(); const qc = useQueryClient(); const { can } = useAuth();
  const q = useQuery({ queryKey: ['req', id], queryFn: () => get(`/admin/requests/${id}`) });
  const [notes, setNotes] = useState<string | null>(null); const [confirm, setConfirm] = useState(false); const { busy, err, run } = useAct(); const [msg, setMsg] = useState('');
  const [editItems, setEditItems] = useState<any[] | null>(null); const [pick, setPick] = useState('');
  const dishes = useQuery({ queryKey: ['dishes-all'], queryFn: () => get<any[]>('/admin/menu/dishes'), enabled: editItems !== null });
  const reload = () => { qc.invalidateQueries({ queryKey: ['req', id] }); qc.invalidateQueries({ queryKey: ['reqs'] }); qc.invalidateQueries({ queryKey: ['dash'] }); };
  if (q.isLoading) return <Loading />; if (q.error) return <Err e={q.error} />; const r = q.data;
  const closed = ['confirmed', 'completed', 'cancelled'].includes(r.status); const manage = can('requests.manage'), quotes = can('quotes.manage');
  return <div className="stack">
    <div className="between wrap"><div><Link to="/requests" className="small">← Requests</Link><h1>{r.requestNo} <Badge s={r.status} /></h1></div>
      <div className="row wrap">{manage && !closed && <button className="btn ghost" disabled={busy} onClick={async () => { const reason = await askPrompt('Reason for cancelling this request?', { title: 'Cancel request', ok: 'Cancel request' }); if (reason) run(async () => { await api('PATCH', `/admin/requests/${r.id}`, { status: 'cancelled', cancelReason: reason }); reload(); }); }}>Cancel request</button>}
        {can('bookings.manage') && r.status === 'quote_approved' && <button className="btn primary" onClick={() => setConfirm(true)}>Confirm booking…</button>}</div></div>
    <Err e={err} />{msg && <div className="alert ok">{msg}</div>}
    {r.booking && <div className="alert ok">Booking {r.booking.bookingNo}: {fmtDate(r.booking.eventDate)} · {label(r.booking.slot)} · {label(r.booking.status)}{r.booking.cancelledReason && ` (${r.booking.cancelledReason})`}</div>}
    <div className="grid2">
      <Card title="Customer"><dl><dt>Name</dt><dd>{r.customerName}</dd><dt>Mobile</dt><dd>{r.customerPhone}</dd><dt>Email</dt><dd>{r.customerEmail || '—'}</dd><dt>Address</dt><dd>{r.customerAddress || '—'}</dd></dl></Card>
      <Card title="Event"><dl><dt>Function</dt><dd>{label(r.functionType)}</dd><dt>Date</dt><dd>{fmtDate(r.eventDate)} · {r.eventTime}</dd><dt>Venue</dt><dd>{r.venueName}, {r.venueAddress}</dd><dt>Guests</dt><dd>{r.guestCount} · {label(r.foodPref)}</dd><dt>Estimate</dt><dd>{r.estimatedTotal != null ? inr(r.estimatedTotal) : '—'}{r.estimateNote && <div className="muted small">{r.estimateNote}</div>}</dd>{r.specialInstructions && <><dt>Instructions</dt><dd>{r.specialInstructions}</dd></>}</dl></Card>
    </div>
    <Card title={<>Menu {r.package && <span className="ta"> · {r.package.nameTa}</span>}</>} actions={manage && !closed && editItems === null && <button className="btn ghost" onClick={() => setEditItems(r.items.map((i: any) => ({ dishId: i.dishId, nameTa: i.nameTa, quantity: i.quantity, isExtra: i.isExtra })))}>Edit dishes</button>}>
      {editItems === null ? (r.items.length ? <ul className="chips">{r.items.map((i: any) => <li key={i.id} className="ta">{i.foodType === 'veg' ? '🟢' : '🔴'} {i.nameTa}{i.quantity > 1 && ` × ${i.quantity}`}{i.isExtra && <small> (extra)</small>}</li>)}</ul> : <Empty>No individual dishes — package menu applies.</Empty>) : <>
        {editItems.map((i, k) => <div className="inline" key={i.dishId}><span className="ta grow">{i.nameTa}</span><input type="number" min={1} style={{ maxWidth: 90 }} value={i.quantity} onChange={(e) => setEditItems(editItems.map((x, j) => j === k ? { ...x, quantity: Math.max(1, Number(e.target.value)) } : x))} /><button className="btn ghost" onClick={() => setEditItems(editItems.filter((_, j) => j !== k))}>Remove</button></div>)}
        <div className="inline"><select className="ta" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Add a dish…</option>{dishes.data?.filter((d) => d.active && !editItems.some((i) => i.dishId === d.id)).map((d) => <option key={d.id} value={d.id}>{d.nameTa}</option>)}</select>
          <button className="btn ghost" disabled={!pick} onClick={() => { const d = dishes.data!.find((x) => x.id === Number(pick))!; setEditItems([...editItems, { dishId: d.id, nameTa: d.nameTa, quantity: 1, isExtra: true }]); setPick(''); }}>Add</button></div>
        <div className="row"><button className="btn" onClick={() => setEditItems(null)}>Cancel</button><button className="btn primary" disabled={busy} onClick={() => run(async () => { await api('PUT', `/admin/requests/${r.id}/items`, { items: editItems.map(({ dishId, quantity, isExtra }) => ({ dishId, quantity, isExtra })) }); setEditItems(null); setMsg('Menu updated. New quotation versions will use this menu.'); reload(); })}>Save menu</button></div></>}
    </Card>
    <Card title="Internal notes (never shown to customer)"><textarea rows={3} disabled={!manage} value={notes ?? r.internalNotes ?? ''} onChange={(e) => setNotes(e.target.value)} />
      {manage && notes !== null && <button className="btn" disabled={busy} onClick={() => run(async () => { await api('PATCH', `/admin/requests/${r.id}`, { internalNotes: notes }); setNotes(null); reload(); })}>Save notes</button>}</Card>
    {quotes && (r.quotation ? <QuoteEditor key={r.quotation.id} quote={r.quotation} onChange={reload} /> : !closed ? <Card title="Quotation"><p>No quotation yet. A draft is prefilled from the request and package.</p>
      <button className="btn primary" disabled={busy} onClick={() => run(async () => { await api('POST', `/admin/requests/${r.id}/quotation`); reload(); })}>Create quotation</button></Card> : null)}
    <Card title="Status history">{r.history.length ? <ul className="timeline">{r.history.map((h: any) => <li key={h.id}><Badge s={h.status} /> <span className="muted small">{new Date(h.createdAt).toLocaleString('en-IN')}</span>{h.note && <div className="small">{h.note}</div>}</li>)}</ul> : <Empty>No history.</Empty>}</Card>
    {confirm && <ConfirmModal r={r} onClose={() => setConfirm(false)} onDone={() => { setConfirm(false); setMsg('Booking confirmed.'); reload(); }} />}
  </div>;
}

/** Get the sent quotation to the customer outside the app: WhatsApp, e-mail with the PDF attached, SMS, or a copyable 7-day link. */
function SharePanel({ quoteId }: { quoteId: number }) {
  const { err, run } = useAct(); const [note, setNote] = useState(''); const [to, setTo] = useState('');
  const s = useQuery({ queryKey: ['qshare', quoteId], queryFn: () => get<any>(`/admin/quotations/${quoteId}/share`), staleTime: 60_000 });
  if (s.isLoading) return null; if (s.error || !s.data) return null; const d = s.data;
  const copy = async () => { try { await navigator.clipboard.writeText(d.message); setNote('Message and PDF link copied.'); } catch { setNote(d.url); } };
  return <div className="sharebar" role="group" aria-label="Send quotation">
    <span className="sh-t">Send the PDF</span>
    <a className="btn wa" href={d.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>
    <button className="btn" onClick={() => run(async () => { const r = await api<any>('POST', `/admin/quotations/${quoteId}/email`, to ? { to } : {}); setNote(`E-mail with the PDF sent to ${r.to}.`); })}>E-mail PDF</button>
    {!d.email && <input type="email" placeholder="Customer e-mail" value={to} onChange={(e) => setTo(e.target.value)} style={{ maxWidth: 220 }} aria-label="Customer e-mail" />}
    <a className="btn ghost" href={d.sms}>SMS</a><button className="btn ghost" onClick={copy}>Copy link</button>
    {note && <span className="small ok-t">{note}</span>}<Err e={err} />
    {!d.emailConfigured && <span className="muted small">E-mail needs SMTP set up on the server; WhatsApp, SMS and the link work now. The customer also gets the PDF in the app.</span>}</div>;
}
