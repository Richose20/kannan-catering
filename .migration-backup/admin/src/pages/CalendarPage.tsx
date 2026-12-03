import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { get, iso, label, fmtDate, inr } from '../api';
import { Badge, Err, Loading, MenuList, PrefBadge, STATUSES } from '../ui';
type V = 'day' | 'week' | 'month' | 'year';
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const startWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function CalendarPage() {
  const [sp] = useSearchParams(); const qd = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('date') ?? '') ? sp.get('date')! : null;
  const [v, setV] = useState<V>(qd ? 'day' : 'month'); const [cur, setCur] = useState(qd ? new Date(qd + 'T00:00:00') : new Date());
  let from: Date, to: Date;
  if (v === 'day') from = to = cur; else if (v === 'week') { from = startWeek(cur); to = addDays(from, 6); }
  else if (v === 'month') { const f = new Date(cur.getFullYear(), cur.getMonth(), 1); from = startWeek(f); to = addDays(from, 41); } else { from = new Date(cur.getFullYear(), 0, 1); to = new Date(cur.getFullYear(), 11, 31); }
  const q = useQuery({ queryKey: ['cal', iso(from), iso(to)], queryFn: () => get(`/admin/calendar?from=${iso(from)}&to=${iso(to)}`) });
  const events: any[] = q.data?.events ?? [], blocked: any[] = q.data?.blocked ?? [], slots: any[] = q.data?.slots ?? [];
  const on = (d: string) => events.filter((e) => e.date === d); const blk = (d: string) => blocked.filter((b) => String(b.date).slice(0, 10) === d);
  const step = (n: number) => setCur(v === 'day' ? addDays(cur, n) : v === 'week' ? addDays(cur, 7 * n) : v === 'month' ? new Date(cur.getFullYear(), cur.getMonth() + n, 1) : new Date(cur.getFullYear() + n, 0, 1));
  const title = v === 'day' ? fmtDate(iso(cur)) : v === 'week' ? `${fmtDate(iso(from))} – ${fmtDate(iso(to))}` : v === 'month' ? `${MON[cur.getMonth()]} ${cur.getFullYear()}` : String(cur.getFullYear());
  const Ev = ({ e }: { e: any }) => <Link to={`/requests/${e.requestId}`} className={`ev s-${e.status}`} title={`${e.customerName} · ${label(e.functionType)} · ${e.guests} guests · ${e.venue}`}><b>{label(e.slot).slice(0, 3)}</b> {e.customerName}{!e.slotFixed && <i title="Slot is the customer's preference, not confirmed"> ?</i>}</Link>;
  const today = iso(new Date());
  return <div className="stack"><div className="between wrap"><h1>Calendar</h1><div className="tabs">{(['day', 'week', 'month', 'year'] as V[]).map((x) => <button key={x} className={v === x ? 'on' : ''} onClick={() => setV(x)}>{label(x)}</button>)}</div></div>
    <div className="between wrap"><div className="row"><button className="btn" onClick={() => step(-1)} aria-label="Previous">‹</button><button className="btn" onClick={() => setCur(new Date())}>Today</button><button className="btn" onClick={() => step(1)} aria-label="Next">›</button></div><h2 className="calt">{title}</h2></div>
    <div className="legend">{STATUSES.map((s) => <span key={s}><i className={`dot s-${s}`} />{label(s)}</span>)}<span><i className="dot blocked" />Blocked</span></div>
    <Err e={q.error} />{q.isLoading && <Loading />}
    {!q.isLoading && v === 'month' && <div className="month">{DOW.map((d) => <div key={d} className="dow">{d}</div>)}{Array.from({ length: 42 }, (_, i) => { const d = addDays(from, i), k = iso(d); const es = on(k); return <div key={k} className={`cell ${d.getMonth() !== cur.getMonth() ? 'other' : ''} ${k === today ? 'today' : ''}`} onClick={() => { setCur(d); setV('day'); }}>
      <div className="dn">{d.getDate()}</div>{blk(k).map((b) => <div key={b.id} className="ev blocked">Blocked{b.slot ? ` · ${label(b.slot)}` : ''}</div>)}{es.slice(0, 3).map((e) => <div key={e.requestId} onClick={(x) => x.stopPropagation()}><Ev e={e} /></div>)}{es.length > 3 && <div className="small muted">+{es.length - 3} more</div>}</div>; })}</div>}
    {!q.isLoading && v === 'week' && <div className="week">{Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i), k = iso(d); return <div key={k} className={`wcol ${k === today ? 'today' : ''}`}><div className="dow" onClick={() => { setCur(d); setV('day'); }}>{DOW[i]} {d.getDate()}</div>
      {blk(k).map((b) => <div key={b.id} className="ev blocked">Blocked{b.slot ? ` · ${label(b.slot)}` : ''}{b.reason && `: ${b.reason}`}</div>)}{on(k).length ? on(k).map((e) => <Ev key={e.requestId} e={e} />) : <div className="muted small">—</div>}</div>; })}</div>}
    {v === 'day' && <DayPanel date={iso(cur)} blocked={blk(iso(cur))} />}
    {!q.isLoading && v === 'year' && <div className="year">{MON.map((m, mi) => { const first = new Date(cur.getFullYear(), mi, 1), off = (first.getDay() + 6) % 7, n = new Date(cur.getFullYear(), mi + 1, 0).getDate();
      return <div key={m} className="mini"><h4 onClick={() => { setCur(first); setV('month'); }}>{m}</h4><div className="mg">{DOW.map((d) => <span key={d} className="small muted">{d[0]}</span>)}{Array.from({ length: off }, (_, i) => <span key={'o' + i} />)}{Array.from({ length: n }, (_, i) => { const k = iso(new Date(cur.getFullYear(), mi, i + 1)); const es = on(k); const top = es.length ? STATUSES.find((s) => es.some((e) => e.status === s)) : null;
        return <button key={k} className={`md ${top ? 's-' + top : ''} ${blk(k).length ? 'blk' : ''}`} title={es.length ? `${es.length} event(s)` : ''} onClick={() => { setCur(new Date(k + 'T00:00:00')); setV('day'); }}>{i + 1}</button>; })}</div></div>; })}</div>}
  </div>;
}

const STAT_LBL: Record<string, string> = { request_pending: 'Request pending', quote_sent: 'Quote sent', approved: 'Customer approved', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' };
/** Everything on one date: totals plus a card per function (any number per date), each with its complete selected menu. */
function DayPanel({ date, blocked }: { date: string; blocked: any[] }) {
  const q = useQuery({ queryKey: ['bi-day', date], queryFn: () => get(`/admin/bi/day?date=${date}`), refetchInterval: 30_000 });
  if (q.isLoading) return <Loading />; if (q.error) return <Err e={q.error} />; const d = q.data, t = d.totals;
  const when = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();
  return <div className="stack">
    {blocked.map((b) => <div key={b.id} className="alert err">Blocked{b.slot ? ` (${label(b.slot)})` : ' (whole day)'}{b.reason && `: ${b.reason}`}</div>)}
    <section className="daysum"><h3>{when}</h3><div className="dsg">
      <div><span>Total events</span><b>{t.events}</b></div><div><span>Total guests</span><b>{t.guests.toLocaleString('en-IN')}</b></div>
      <div><span>Expected revenue</span><b>{inr(t.expectedRevenue)}</b></div><div><span>Collected</span><b className="up">{inr(t.collected)}</b></div><div><span>Pending</span><b className="dn">{inr(t.pending)}</b></div></div></section>
    {!d.events.length ? <div className="empty">No functions on this date.</div> : <div className="evgrid">{d.events.map((e: any) => <article key={e.requestId} className={`evcard s-${e.status}`}>
      <header><div><b>{e.bookingNo ?? e.requestNo}</b><span className="muted small"> {e.bookingNo ? e.requestNo : 'Request'}</span></div><span className="stpill" style={{ background: 'var(--bg)', color: 'var(--c)' }}>{STAT_LBL[e.status]}</span></header>
      <h4>{e.customerName}</h4><div className="evmeta"><span>{label(e.functionType)}</span><span>{e.eventTime || label(e.time)}</span><span>{e.guests} guests</span><PrefBadge p={e.foodPref} /></div>
      <div className="muted small">{e.venue} · {e.customerPhone}</div>
      <div className="evsec"><h5>Selected menu</h5><MenuList items={e.menu} max={4} />{e.specialInstructions && <p className="muted small">Note: {e.specialInstructions}</p>}</div>
      <div className="evfin"><div><span>Quotation</span><b>{e.quotation ? inr(e.quotation.total) : '—'}</b>{e.quotation && <small>v{e.quotation.version} · {label(e.quotation.status)}</small>}</div><div><span>Received</span><b>{e.payment ? inr(e.payment.received) : '—'}</b></div><div><span>Balance</span><b>{e.payment ? inr(e.payment.balance) : '—'}</b></div></div>
      <div className="row wrap"><Link className="btn ghost" to={`/requests/${e.requestId}`}>Open request</Link>{e.bookingId && <Link className="btn ghost" to={`/bookings/${e.bookingId}/workspace`}>Event workspace</Link>}</div></article>)}</div>}
  </div>;
}
