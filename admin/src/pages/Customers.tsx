import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, get, inr, fmtDate, label } from '../api';
import { useAuth } from '../auth';
import './crm.css';
import { Badge, Empty, Err, Field, Loading, Modal, useAct } from '../ui';

const ago = (d?: string | null) => { if (!d) return 'Never'; const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5); return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`; };
const FILTERS: [string, string][] = [['all', 'All'], ['active', 'Active accounts'], ['overdue', 'Overdue'], ['repeat', 'Repeat'], ['new', 'New (30 days)'], ['inactive30', 'Not seen in 30 days'], ['blocked', 'Blocked']];

function Controls({ c, onDone }: { c: any; onDone: () => void }) {
  const { busy, err, run } = useAct(); const [msg, setMsg] = useState(''); const [temp, setTemp] = useState('');
  const [pw, setPw] = useState(''); const [askBlock, setAskBlock] = useState(false); const [edit, setEdit] = useState({ name: c.name, email: c.email ?? '', phone: c.phone, username: c.username ?? '' });
  const act = async (f: () => Promise<any>, ok: string) => { setMsg(''); const r = await run(f); if (r !== undefined) { setMsg(ok); onDone(); } return r; };
  return <div className="stack">
    <div className="subcard stack">
      <b>Reset password</b>
      <div className="muted small">Leave the box empty to create a temporary password. The customer is signed out of every device and gets a notification.</div>
      <div className="row wrap"><input type="text" autoComplete="off" placeholder="New password (min 8) — optional" value={pw} onChange={(e) => setPw(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
        <button className="btn prim" disabled={busy || (pw.length > 0 && pw.length < 8)} onClick={async () => { const r = await act(() => api('POST', `/admin/crm/${c.id}/reset-password`, pw ? { newPassword: pw } : {}), pw ? 'Password changed.' : 'Temporary password created.'); if (r) { setTemp(r.password ?? ''); setPw(''); } }}>{pw ? 'Set password' : 'Create temporary password'}</button></div>
      {temp && <div className="alert ok">Temporary password: <b style={{ userSelect: 'all', fontFamily: 'monospace', fontSize: 16 }}>{temp}</b><div className="muted small">Shown only now. Give it to the customer and ask them to change it.</div></div>}
    </div>
    <div className="subcard stack">
      <b>Login details</b>
      <div className="muted small">The mobile number is the login name. A username is an optional extra way to sign in. Changing either signs the customer out.</div>
      <div className="grid2"><Field l="Name"><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
        <Field l="Mobile number (login)"><input inputMode="numeric" maxLength={10} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field l="Username (optional)"><input autoCapitalize="none" value={edit.username} onChange={(e) => setEdit({ ...edit, username: e.target.value })} placeholder="e.g. arun.kumar" /></Field>
        <Field l="E-mail"><input type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field></div>
      <div><button className="btn prim" disabled={busy} onClick={() => { const b: any = {}; if (edit.name !== c.name) b.name = edit.name; if (edit.phone !== c.phone) b.phone = edit.phone; if (edit.username !== (c.username ?? '')) b.username = edit.username; if (edit.email !== (c.email ?? '')) b.email = edit.email;
        if (!Object.keys(b).length) return setMsg('Nothing changed.'); void act(() => api('PATCH', `/admin/crm/${c.id}`, b), 'Details saved.'); }}>Save details</button></div>
    </div>
    <div className="subcard stack">
      <b>Account access</b>
      <div className="row wrap">
        {c.active && askBlock ? <span className="row wrap"><b className="small">Block {c.name}? They are signed out and cannot log in.</b>
          <button className="btn danger" disabled={busy} onClick={async () => { await act(() => api('POST', `/admin/crm/${c.id}/active`, { active: false }), 'Account blocked.'); setAskBlock(false); }}>Yes, block</button>
          <button className="btn" onClick={() => setAskBlock(false)}>Cancel</button></span>
          : <button className={`btn ${c.active ? 'danger' : 'prim'}`} disabled={busy} onClick={() => c.active ? setAskBlock(true) : act(() => api('POST', `/admin/crm/${c.id}/active`, { active: true }), 'Account activated.')}>{c.active ? 'Block account' : 'Activate account'}</button>}
        <button className="btn" disabled={busy} onClick={() => act(() => api('POST', `/admin/crm/${c.id}/unlock`), 'Login lock cleared.')}>Clear login lock</button>
        <button className="btn" disabled={busy} onClick={() => act(() => api('POST', `/admin/crm/${c.id}/sign-out`), 'Signed out of all devices.')}>Sign out everywhere</button></div>
      <div className="muted small">{c.open_sessions} open sign-in{c.open_sessions === 1 ? '' : 's'}{c.locked_until && new Date(c.locked_until) > new Date() ? ' · currently locked after wrong passwords' : ''}</div>
    </div>
    <Err e={err} />{msg && <div className="alert ok">{msg}</div>}
  </div>;
}

function Detail({ id, onClose }: { id: number; onClose: () => void }) {
  const qc = useQueryClient(); const { can, me } = useAuth(); const { busy, err, run } = useAct(); const [note, setNote] = useState(''); const [tab, setTab] = useState('history');
  const q = useQuery({ queryKey: ['crm', id], queryFn: () => get(`/admin/crm/${id}`) });
  const n = useQuery({ queryKey: ['cust', id], queryFn: () => get(`/admin/customers/${id}`) });
  const c = q.data; const t = c?.totals; const refresh = () => { qc.invalidateQueries({ queryKey: ['crm', id] }); qc.invalidateQueries({ queryKey: ['crmlist'] }); qc.invalidateQueries({ queryKey: ['crmsum'] }); };
  const canControl = can('crm.manage') && ['super_admin', 'admin'].includes(me?.role ?? '');
  return <Modal cls="crm" title={c ? `${c.name} · ${c.phone}` : 'Customer'} onClose={onClose}>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : <div className="stack">
      <div className="muted small">{c.email || 'No e-mail'}{c.username ? ` · @${c.username}` : ''} · Joined {fmtDate(c.created_at)} · Last seen {ago(c.last_seen)} · {c.active ? 'Account active' : <b style={{ color: '#C0463B' }}>Account blocked</b>}</div>
      <div className="kpis4">
        <div><span>Total business</span><b>{inr(t.business)}</b></div><div><span>Paid</span><b className="up">{inr(t.paid)}</b></div>
        <div><span>Balance due</span><b>{inr(t.due)}</b></div><div><span>Overdue</span><b className={t.overdue > 0 ? 'dn' : ''}>{inr(t.overdue)}</b></div>
        <div><span>Bookings</span><b>{t.bookings}</b></div><div><span>Requests</span><b>{t.requests}</b></div></div>
      <div className="tabs" role="tablist">{[['history', 'History'], ['payments', 'Payments'], ['notes', 'Notes'], ...(canControl ? [['controls', 'Controls']] : [])].map(([k, l]) => <button key={k} role="tab" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

      {tab === 'history' && <>
        <h4>Bookings ({c.bookings.length})</h4>
        {c.bookings.length ? <><div className="tablewrap rtable"><table><thead><tr><th>Booking</th><th>Event</th><th>Value</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead><tbody>{c.bookings.map((b: any) => <tr key={b.id}>
          <td><Link to={`/requests/${b.request_id}`}>{b.booking_no}</Link><div className="muted small">{label(b.function_type)} · {b.guest_count} guests</div></td><td>{fmtDate(b.event_date)}<div className="muted small">{label(b.slot)}</div></td>
          <td>{inr(b.total)}</td><td>{inr(b.paid)}</td><td style={b.overdue ? { color: '#C0463B', fontWeight: 700 } : undefined}>{inr(b.balance)}{b.overdue && <div className="small">Overdue</div>}</td><td><Badge s={b.status} /></td></tr>)}</tbody></table></div>
          <div className="rcards">{c.bookings.map((b: any) => <div key={b.id} className="rc"><div className="top"><Link to={`/requests/${b.request_id}`}><b>{b.booking_no}</b></Link><Badge s={b.status} /></div><div className="meta"><span>{label(b.function_type)} · {b.guest_count} guests</span><span>{fmtDate(b.event_date)} · {label(b.slot)}</span></div><div className="money"><span>Value<b>{inr(b.total)}</b></span><span>Paid<b>{inr(b.paid)}</b></span><span>Balance<b style={b.overdue ? { color: '#C0463B' } : undefined}>{inr(b.balance)}</b></span></div>{b.overdue && <div className="small" style={{ color: '#C0463B', fontWeight: 700 }}>Overdue — event date has passed</div>}</div>)}</div></> : <Empty>No bookings yet.</Empty>}
        <h4>Requests ({c.requests.length})</h4>
        {c.requests.length ? <ul className="plain">{c.requests.map((r: any) => <li key={r.id}><Link to={`/requests/${r.id}`}>{r.request_no}</Link> · {label(r.function_type)} · {fmtDate(r.event_date)} · {r.guest_count} guests <Badge s={r.status} /></li>)}</ul> : <Empty>No requests yet.</Empty>}
        <h4>Recent account activity</h4>
        {c.activity.length ? <ul className="plain">{c.activity.map((a: any, i: number) => <li key={i}>{label(a.action.replace('crm.', 'admin ').replace('.', ' '))} <span className="muted small">· {new Date(a.created_at).toLocaleString('en-IN')}</span></li>)}</ul> : <Empty>No activity recorded.</Empty>}
      </>}

      {tab === 'payments' && (c.payments.length ? <><div className="tablewrap rtable"><table><thead><tr><th>Receipt</th><th>Date</th><th>Booking</th><th>Method</th><th>Amount</th></tr></thead><tbody>{c.payments.map((p: any) => <tr key={p.id} style={p.status === 'void' ? { opacity: 0.5, textDecoration: 'line-through' } : undefined}><td>{p.receipt_no}</td><td>{fmtDate(p.paid_on)}</td><td>{p.booking_no}</td><td>{label(p.method)}</td><td>{inr(p.amount)}</td></tr>)}</tbody></table></div>
        <div className="rcards">{c.payments.map((p: any) => <div key={p.id} className="rc" style={p.status === 'void' ? { opacity: 0.5 } : undefined}><div className="top"><b>{p.receipt_no}</b><b>{inr(p.amount)}</b></div><div className="meta"><span>{fmtDate(p.paid_on)}</span><span>{p.booking_no}</span><span>{label(p.method)}{p.status === 'void' ? ' · voided' : ''}</span></div></div>)}</div></> : <Empty>No payments yet.</Empty>)}

      {tab === 'notes' && <>
        <h4>Feedback</h4>{n.data?.feedback?.length ? <ul className="plain">{n.data.feedback.map((f: any) => <li key={f.id}>{f.booking_no}: {'★'.repeat(f.rating)}{f.comment && ` — ${f.comment}`}</li>)}</ul> : <Empty>No feedback yet.</Empty>}
        <h4>Notes (staff only)</h4>{(n.data?.notes ?? []).map((x: any) => <div key={x.id} className="subcard">{x.note}<div className="muted small">{new Date(x.createdAt).toLocaleString('en-IN')}</div></div>)}
        {can('crm.manage') && <><textarea rows={2} placeholder="Add a private note…" value={note} onChange={(e) => setNote(e.target.value)} /><Err e={err} />
          <div><button className="btn" disabled={busy || !note.trim()} onClick={async () => { if (await run(() => api('POST', `/admin/customers/${id}/notes`, { note: note.trim() }))) { setNote(''); qc.invalidateQueries({ queryKey: ['cust', id] }); } }}>Add note</button></div></>}
      </>}

      {tab === 'controls' && canControl && <Controls c={c} onDone={refresh} />}
    </div>}
  </Modal>;
}

export default function Customers() {
  const [q, setQ] = useState(''); const [status, setStatus] = useState('all'); const [sort, setSort] = useState('recent'); const [open, setOpen] = useState<number | null>(null);
  const s = useQuery({ queryKey: ['crmsum'], queryFn: () => get('/admin/crm/summary') });
  const r = useQuery({ queryKey: ['crmlist', q, status, sort], queryFn: () => get<any[]>(`/admin/crm/list?status=${status}&sort=${sort}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`) });
  const d = s.data;
  return <div className="stack"><h1>Customers</h1>
    {s.error ? <Err e={s.error} /> : d && <div className="kpis4">
      <div><span>Total customers</span><b>{d.total}</b></div>
      <div><span>Active in last 30 days</span><b className="up">{d.active_30d}</b></div>
      <div><span>Active in last 7 days</span><b>{d.active_7d}</b></div>
      <div><span>New this month</span><b>{d.new_this_month}</b></div>
      <div><span>Repeat customers</span><b>{d.repeat_customers}</b></div>
      <div><span>Blocked accounts</span><b className={d.blocked ? 'dn' : ''}>{d.blocked}</b></div>
      <div><span>Total business</span><b>{inr(d.business)}</b></div>
      <div><span>Collected</span><b className="up">{inr(d.collected)}</b></div>
      <div><span>Balance due</span><b>{inr(d.due)}</b></div>
      <div><span>Overdue ({d.with_overdue} customer{d.with_overdue === 1 ? '' : 's'})</span><b className={d.overdue > 0 ? 'dn' : ''}>{inr(d.overdue)}</b></div></div>}
    <div className="row wrap"><input type="search" placeholder="Search name, mobile, username or e-mail…" value={q} onChange={(e) => setQ(e.target.value)} inputMode="search" style={{ flex: 1, minWidth: 220 }} />
      <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="recent">Newest first</option><option value="business">Most business</option><option value="overdue">Most overdue</option><option value="seen">Recently active</option><option value="name">Name A–Z</option></select></div>
    <div className="chipbar">{FILTERS.map(([k, l]) => <button key={k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}</button>)}</div>
    {r.isLoading ? <Loading /> : r.error ? <Err e={r.error} /> : !r.data?.length ? <Empty>{q || status !== 'all' ? 'No customer matches.' : 'No customers yet.'}</Empty> :
      <><div className="tablewrap rtable"><table><thead><tr><th>Customer</th><th>Requests</th><th>Bookings</th><th>Business</th><th>Paid</th><th>Due</th><th>Overdue</th><th>Last seen</th><th>Status</th></tr></thead><tbody>{r.data.map((c) =>
        <tr key={c.id} className="click" onClick={() => setOpen(c.id)}><td><b>{c.name}</b><div className="muted small">{c.phone}{c.username ? ` · @${c.username}` : ''}</div></td><td>{c.requests}</td><td>{c.bookings}</td><td>{inr(c.business)}</td><td>{inr(c.paid)}</td><td>{inr(c.due)}</td>
          <td style={c.overdue > 0 ? { color: '#C0463B', fontWeight: 700 } : undefined}>{c.overdue > 0 ? inr(c.overdue) : '—'}</td><td>{ago(c.last_seen)}</td><td>{c.active ? <span className="badge b-confirmed">Active</span> : <span className="badge b-cancelled">Blocked</span>}</td></tr>)}</tbody></table></div>
      <div className="rcards">{r.data.map((c) => <div key={c.id} className="rc" role="button" tabIndex={0} onClick={() => setOpen(c.id)} onKeyDown={(e) => e.key === 'Enter' && setOpen(c.id)}><div className="top"><span className="nm">{c.name}</span>{c.active ? <span className="badge b-confirmed">Active</span> : <span className="badge b-cancelled">Blocked</span>}</div><div className="meta"><span>{c.phone}{c.username ? ` · @${c.username}` : ''}</span><span>Last seen {ago(c.last_seen)}</span></div><div className="money"><span>Business<b>{inr(c.business)}</b></span><span>Due<b>{inr(c.due)}</b></span><span>Overdue<b style={c.overdue > 0 ? { color: '#C0463B' } : undefined}>{c.overdue > 0 ? inr(c.overdue) : '—'}</b></span></div><div className="meta"><span>{c.requests} request{c.requests === 1 ? '' : 's'}</span><span>{c.bookings} booking{c.bookings === 1 ? '' : 's'}</span></div></div>)}</div></>}
    <div className="muted small">Business = approved quotation value of confirmed and completed bookings. Overdue = unpaid balance on events whose date has passed.</div>
    {open && <Detail id={open} onClose={() => { setOpen(null); }} />}</div>;
}
