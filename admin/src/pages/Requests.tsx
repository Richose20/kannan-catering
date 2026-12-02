import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { get, fmtDate, label, inr } from '../api';
import { Badge, Empty, Err, Loading, MenuList, PrefBadge } from '../ui';
const PENDING = ['submitted', 'under_review', 'changes_requested'];   // "Pending" = still needs the team's action
const ST = ['submitted', 'under_review', 'quote_sent', 'changes_requested', 'quote_approved', 'confirmed', 'completed', 'cancelled'];
export default function Requests() {
  const nav = useNavigate(); const [sp, setSp] = useSearchParams(); const status = sp.get('status') ?? '';
  const setStatus = (v: string) => { const n = new URLSearchParams(sp); v ? n.set('status', v) : n.delete('status'); setSp(n, { replace: true }); };
  const [q, setQ] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const qs = new URLSearchParams(Object.entries({ status: status === 'pending' ? '' : status, q, from, to }).filter(([, v]) => v) as [string, string][]).toString();
  const r = useQuery({ queryKey: ['reqs', qs], queryFn: () => get<any[]>('/admin/requests?' + qs), refetchInterval: 20_000, select: (d) => status === 'pending' ? d.filter((x) => PENDING.includes(x.status)) : d });
  return <div className="stack"><h1>Requests</h1>
    <div className="chipbar" role="tablist" aria-label="Status">{[['', 'All'], ['pending', 'Pending'], ...ST.map((s) => [s, label(s)])].map(([k, l]) => <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}</button>)}</div>
    <div className="filters"><input placeholder="Search mobile, name or request no." value={q} onChange={(e) => setQ(e.target.value)} />
      <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All statuses</option><option value="pending">Pending (needs action)</option>{ST.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
      <input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} /></div>
    {r.isLoading ? <Loading /> : r.error ? <Err e={r.error} /> : !r.data?.length ? <Empty>No requests match.</Empty> : <>
      <div className="tablewrap rtable"><table><thead><tr><th>Request</th><th>Customer</th><th>Function</th><th>Event date</th><th>Guests</th><th>Food</th><th>Selected menu</th><th className="r">Estimate</th><th>Status</th></tr></thead>
        <tbody>{r.data.map((x) => <tr key={x.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/requests/${x.id}`)}><td><Link to={`/requests/${x.id}`}><b>{x.requestNo}</b></Link></td><td>{x.customerName}<div className="muted small">{x.customerPhone}</div></td><td>{label(x.functionType)}</td><td>{fmtDate(x.eventDate)}<div className="muted small">{x.eventTime}</div></td><td>{x.guestCount}</td><td><PrefBadge p={x.foodPref} /></td>
          <td><MenuList items={x.menu} pkg={x.packageName} /></td><td className="r">{x.estimatedTotal != null ? inr(x.estimatedTotal) : '—'}</td><td><Badge s={x.status} /></td></tr>)}</tbody></table></div>
      <div className="rcards">{r.data.map((x) => <Link key={x.id} to={`/requests/${x.id}`} className="rc"><div className="top"><b>{x.requestNo}</b><Badge s={x.status} /></div><div className="nm">{x.customerName}</div>
        <div className="meta"><span>{label(x.functionType)}</span><span>{fmtDate(x.eventDate)}</span><span>{x.guestCount} guests</span><PrefBadge p={x.foodPref} /></div><div className="muted small">{x.customerPhone}</div><MenuList items={x.menu} pkg={x.packageName} max={2} /></Link>)}</div></>}
  </div>;
}
