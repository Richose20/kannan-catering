import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { api, get, inr, fmtDate, label } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, Err, Loading, MenuList, PrefBadge, useAct } from '../ui';
import { askConfirm, askPrompt } from '../dialog';
import InvoiceModal from '../InvoiceModal';
const today = () => new Date().toISOString().slice(0, 10);
const FILTERS: [string, string][] = [['all', 'All'], ['upcoming', 'Upcoming'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled'], ['payment_pending', 'Payment pending'], ['veg', 'Veg'], ['non_veg', 'Non-Veg']];
const keep: Record<string, (b: any) => boolean> = {
  all: () => true, upcoming: (b) => b.status === 'confirmed' && String(b.eventDate).slice(0, 10) >= today(), confirmed: (b) => b.status === 'confirmed', completed: (b) => b.status === 'completed', cancelled: (b) => b.status === 'cancelled',
  payment_pending: (b) => b.status !== 'cancelled' && Number(b.grandTotal ?? 0) - Number(b.paid ?? 0) > 0, veg: (b) => b.foodPref === 'veg', non_veg: (b) => b.foodPref === 'non_veg' || b.foodPref === 'both' };
export default function Bookings() {
  const [sp, setSp] = useSearchParams(); const filter = FILTERS.some(([k]) => k === sp.get('filter')) ? sp.get('filter')! : 'all';
  const [qtext, setQtext] = useState(''); const qc = useQueryClient(); const { can } = useAuth(); const { err, run } = useAct();
  const q = useQuery({ queryKey: ['bks'], queryFn: () => get<any[]>('/admin/bookings'), refetchInterval: 30_000 });
  const [inv, setInv] = useState<{ id: number; fresh?: boolean } | null>(null);
  const done = () => { ['bks', 'dash', 'cal', 'bi', 'bi-insights', 'bell'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); };
  const rows = (q.data ?? []).filter(keep[filter]).filter((b) => !qtext || `${b.bookingNo} ${b.customerName} ${b.customerPhone} ${b.venueName}`.toLowerCase().includes(qtext.toLowerCase()));
  const bal = (b: any) => Math.max(0, Number(b.grandTotal ?? 0) - Number(b.paid ?? 0));
  const actions = (b: any) => <>{can('workspace.view') && b.status !== 'cancelled' && <Link className="btn ghost" to={`/bookings/${b.id}/workspace`}>Workspace</Link>}{can('payments.view') && b.status === 'completed' && <button className="btn primary" onClick={() => setInv({ id: b.id })}>Invoice</button>}{can('bookings.manage') && b.status === 'confirmed' && <><button className="btn ghost" onClick={() => run(async () => { if (await askConfirm(`Mark ${b.bookingNo} (${b.customerName}) as completed? The customer will be notified and you can send the invoice next.`, { title: 'Complete event', ok: 'Mark completed' })) { await api('POST', `/admin/bookings/${b.id}/complete`); done(); setInv({ id: b.id, fresh: true }); } })}>Complete</button>
    <button className="btn ghost" onClick={() => run(async () => { const reason = await askPrompt('Reason for cancelling this booking?', { title: 'Cancel booking', ok: 'Cancel booking' }); if (reason && reason.trim().length >= 3) { await api('POST', `/admin/bookings/${b.id}/cancel`, { reason: reason.trim() }); done(); } })}>Cancel</button></>}</>;
  return <div className="stack"><h1>Bookings</h1>{inv && <InvoiceModal bookingId={inv.id} justCompleted={inv.fresh} onClose={() => setInv(null)} />}
    <div className="chipbar" role="tablist" aria-label="Filter">{FILTERS.map(([k, l]) => <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setSp(k === 'all' ? {} : { filter: k }, { replace: true })}>{l}</button>)}</div>
    <div className="filters f3"><input placeholder="Search booking, customer, mobile or venue" value={qtext} onChange={(e) => setQtext(e.target.value)} /></div><Err e={err} />
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : !rows.length ? <Empty>No bookings match this filter.</Empty> : <>
      <div className="tablewrap rtable"><table><thead><tr><th>Booking</th><th>Customer</th><th>Date / slot</th><th>Function / venue</th><th>Guests</th><th>Food</th><th>Selected menu</th><th className="r">Quotation</th><th className="r">Advance received</th><th className="r">Balance</th><th>Status</th><th></th></tr></thead><tbody>
        {rows.map((b) => <tr key={b.id}><td><Link to={`/requests/${b.requestId}`}><b>{b.bookingNo}</b></Link></td><td>{b.customerName}<div className="muted small">{b.customerPhone}</div></td><td>{fmtDate(b.eventDate)}<div className="muted small">{label(b.slot)}{b.eventTime ? ` · ${b.eventTime}` : ''}</div></td><td>{label(b.functionType)}<div className="muted small">{b.venueName}</div></td><td>{b.guestCount}</td><td><PrefBadge p={b.foodPref} /></td>
          <td><MenuList items={b.menu} /></td><td className="r">{b.grandTotal != null ? inr(b.grandTotal) : '—'}</td><td className="r">{inr(b.paid)}</td><td className="r">{b.grandTotal != null ? inr(bal(b)) : '—'}</td><td><Badge s={b.status} /></td><td className="nowrap">{actions(b)}</td></tr>)}</tbody></table></div>
      <div className="rcards">{rows.map((b) => <div key={b.id} className="rc"><div className="top"><Link to={`/requests/${b.requestId}`}><b>{b.bookingNo}</b></Link><Badge s={b.status} /></div><div className="nm">{b.customerName}</div>
        <div className="meta"><span>{label(b.functionType)}</span><span>{fmtDate(b.eventDate)} · {label(b.slot)}</span><span>{b.guestCount} guests</span><PrefBadge p={b.foodPref} /></div><div className="muted small">{b.venueName} · {b.customerPhone}</div>
        <div className="money"><span>Quotation<b>{b.grandTotal != null ? inr(b.grandTotal) : '—'}</b></span><span>Advance<b>{inr(b.paid)}</b></span><span>Balance<b>{b.grandTotal != null ? inr(bal(b)) : '—'}</b></span></div><MenuList items={b.menu} max={2} /><div className="row wrap">{actions(b)}</div></div>)}</div></>}
  </div>;
}
