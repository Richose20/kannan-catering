import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, get, inr, fmtDate, label } from '../api';
import { useAuth } from '../auth';
import { Badge, Card, Empty, Err, Loading, Modal, useAct } from '../ui';

function Detail({ id, onClose }: { id: number; onClose: () => void }) {
  const qc = useQueryClient(); const { can } = useAuth(); const { busy, err, run } = useAct(); const [note, setNote] = useState('');
  const q = useQuery({ queryKey: ['cust', id], queryFn: () => get(`/admin/customers/${id}`) }); const c = q.data;
  return <Modal title={c ? `${c.name} · ${c.phone}` : 'Customer'} onClose={onClose}>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : <div className="stack">
      <div className="muted small">{c.email || 'No email'} · Joined {fmtDate(c.createdAt)}</div>
      <h4>Requests ({c.requests.length})</h4>{c.requests.length ? <ul className="plain">{c.requests.map((r: any) => <li key={r.id}><Link to={`/requests/${r.id}`}>{r.requestNo}</Link> · {label(r.functionType)} · {fmtDate(r.eventDate)} · {r.guestCount} guests <Badge s={r.status} /></li>)}</ul> : <Empty>None.</Empty>}
      <h4>Bookings ({c.bookings.length})</h4>{c.bookings.length ? <ul className="plain">{c.bookings.map((b: any) => <li key={b.id}>{b.booking_no} · {fmtDate(b.event_date)} · {label(b.slot)} · {b.total != null ? inr(b.total) : '—'} <Badge s={b.status} /></li>)}</ul> : <Empty>None.</Empty>}
      <h4>Quotations ({c.quotations.length})</h4>{c.quotations.length ? <ul className="plain">{c.quotations.map((q: any) => <li key={q.id}>{q.quote_no} · v{q.current_version} · for {q.request_no} <Badge s={q.status} /></li>)}</ul> : <Empty>None.</Empty>}
      <h4>Feedback</h4>{c.feedback.length ? <ul className="plain">{c.feedback.map((f: any) => <li key={f.id}>{f.booking_no}: {'★'.repeat(f.rating)}{f.comment && ` — ${f.comment}`}</li>)}</ul> : <Empty>No feedback yet.</Empty>}
      <h4>Notes (staff only)</h4>{c.notes.map((n: any) => <div key={n.id} className="subcard">{n.note}<div className="muted small">{new Date(n.createdAt).toLocaleString('en-IN')}</div></div>)}
      {can('crm.manage') && <><textarea rows={2} placeholder="Add a private note…" value={note} onChange={(e) => setNote(e.target.value)} /><Err e={err} />
        <button className="btn" disabled={busy || !note.trim()} onClick={async () => { if (await run(() => api('POST', `/admin/customers/${id}/notes`, { note: note.trim() }))) { setNote(''); qc.invalidateQueries({ queryKey: ['cust', id] }); } }}>Add note</button></>}</div>}
  </Modal>;
}
export default function Customers() {
  const [q, setQ] = useState(''); const [open, setOpen] = useState<number | null>(null);
  const r = useQuery({ queryKey: ['custs', q], queryFn: () => get<any[]>('/admin/customers' + (q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '')) });
  return <div className="stack"><h1>Customers</h1><input autoFocus type="search" placeholder="Search by mobile number (or name)…" value={q} onChange={(e) => setQ(e.target.value)} inputMode="search" />
    {r.isLoading ? <Loading /> : r.error ? <Err e={r.error} /> : !r.data?.length ? <Empty>{q ? 'No customer matches that search.' : 'No customers yet.'}</Empty> :
      <div className="tablewrap"><table><thead><tr><th>Mobile</th><th>Name</th><th>Email</th><th>Requests</th><th>Bookings</th><th>Joined</th></tr></thead><tbody>{r.data.map((c) => <tr key={c.id} className="click" onClick={() => setOpen(c.id)}><td><b>{c.phone}</b></td><td>{c.name}</td><td>{c.email || '—'}</td><td>{c.requests}</td><td>{c.bookings}</td><td>{fmtDate(c.created_at)}</td></tr>)}</tbody></table></div>}
    {open && <Detail id={open} onClose={() => setOpen(null)} />}</div>;
}
