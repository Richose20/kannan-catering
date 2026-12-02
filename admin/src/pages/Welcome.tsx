import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { get, fmtDate, label } from '../api';
import { useAuth } from '../auth';
import { Icon } from '../icons';

const SEEN = 'kannan.welcomed', LAST = 'kannan.lastVisit.';
const ss = { get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } } };
const ls = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

/** Shown once per sign-in: what is new since the last visit and what still needs action. */
export default function Welcome() {
  const { me, can } = useAuth(); const nav = useNavigate();
  const [d, setD] = useState<any>(null); const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!me || ss.get(SEEN) === String(me.id)) return;
    const since = ls.get(LAST + me.id) ?? undefined;
    get('/admin/bi/welcome' + (since ? `?since=${encodeURIComponent(since)}` : '')).then((r) => { setD(r); setOpen(true); ss.set(SEEN, String(me.id)); }).catch(() => {});
  }, [me?.id]);
  if (!open || !d || !me) return null;
  const close = (to?: string) => { ls.set(LAST + me.id, new Date().toISOString()); setOpen(false); if (to) nav(to); };
  const first = me.name === 'Super Admin' ? 'Admin' : (me.name || '').split(' ')[0] || 'there';
  const nothing = !d.newRequests && !d.pending && !d.awaitingCustomer && !d.approved && !d.newBookings && !d.todayEvents;
  const row = (n: number, text: string, to: string, tone: string, icon: string, perm = 'requests.view') => n > 0 && <button key={text} className={`wl-row ${tone}`} onClick={() => close(can(perm) ? to : undefined)}>
    <i><Icon n={icon} size={18} /></i><span><b>{n}</b> {text}</span><Icon n="chevron" size={16} /></button>;
  return <div className="modal-bg" role="dialog" aria-modal="true" aria-label="Welcome" onClick={() => close()}>
    <div className="modal wl" onClick={(e) => e.stopPropagation()}>
      <div className="wl-hero"><span className="muted small">{label(me.role)}</span><h2>{hello()}, {first}!</h2>
        <p>{nothing ? 'You are all caught up — no new bookings or pending requests right now.' : <>You have <b>{d.newRequests}</b> new request{d.newRequests === 1 ? '' : 's'} and <b>{d.pending}</b> pending request{d.pending === 1 ? '' : 's'}.</>}</p></div>
      <div className="wl-list">
        {row(d.newRequests, `new request${d.newRequests === 1 ? '' : 's'} since your last visit`, '/requests?status=submitted', 'hot', 'bell')}
        {row(d.pending, `pending request${d.pending === 1 ? '' : 's'} waiting for you${d.changes ? ` (${d.changes} with customer changes)` : ''}`, '/requests?status=pending', 'warn', 'clock')}
        {row(d.approved, `quotation${d.approved === 1 ? '' : 's'} approved by customers — confirm the booking`, '/requests?status=quote_approved', 'good', 'check')}
        {row(d.awaitingCustomer, `quotation${d.awaitingCustomer === 1 ? '' : 's'} awaiting customer reply`, '/requests?status=quote_sent', '', 'bolt')}
        {row(d.newBookings, `new booking${d.newBookings === 1 ? '' : 's'} confirmed since your last visit`, '/bookings', 'good', 'star', 'calendar.view')}
        {row(d.todayEvents, `event${d.todayEvents === 1 ? '' : 's'} today`, '/calendar', 'hot', 'calendar', 'calendar.view')}
      </div>
      {d.latest?.length > 0 && <div className="wl-latest"><b className="small muted">Latest requests</b>{d.latest.map((r: any) => <button key={r.id} className="wl-item" onClick={() => close(can('requests.view') ? `/requests/${r.id}` : undefined)}>
        <span><b>{r.customer_name}</b> · {label(r.function_type)}</span><span className="muted small">{fmtDate(r.event_date)} · {r.guest_count} guests</span></button>)}</div>}
      <button className="btn primary wide" onClick={() => close()}>Go to dashboard</button>
    </div></div>;
}
