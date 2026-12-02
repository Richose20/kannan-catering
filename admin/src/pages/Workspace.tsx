import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get, fmtDate, label } from '../api';
import { useAuth } from '../auth';
import { Card, Empty, Err, Field, Loading, useAct } from '../ui';
import { inr } from '../api';
import { askConfirm } from '../dialog';
import InvoiceModal from '../InvoiceModal';

export default function Workspace() {
  const { id } = useParams(); const { can } = useAuth(); const qc = useQueryClient(); const { err, run } = useAct();
  const q = useQuery({ queryKey: ['ws', id], queryFn: () => get<any>(`/admin/bookings/${id}/workspace`) });
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => get<any[]>('/admin/staff'), enabled: can('staff.manage') });
  const pl = useQuery({ queryKey: ['ws-pl', id], queryFn: () => get<any>(`/admin/bi/event/${id}`), enabled: can('reports.view') }); const [est, setEst] = useState<string | null>(null);
  const [inv, setInv] = useState<{ fresh?: boolean } | null>(null); const [t, setT] = useState({ title: '', dueDate: '', assignedTo: '' }); const [notes, setNotes] = useState<string | null>(null);
  const manage = can('workspace.manage'); const refresh = () => qc.invalidateQueries({ queryKey: ['ws', id] });
  if (q.isLoading) return <Loading />; if (q.error) return <Err e={q.error} />; const d = q.data; const e = d.event;
  return <div className="stack"><div><Link to="/bookings" className="small">← Bookings</Link><h1>{d.booking.bookingNo} · Event workspace</h1>
      <div className="row wrap">{can('bookings.manage') && d.booking.status === 'confirmed' && <button className="btn primary" onClick={() => run(async () => { if (await askConfirm(`Mark ${d.booking.bookingNo} as completed? The customer will be notified and you can send the invoice next.`, { title: 'Complete event', ok: 'Mark completed' })) { await api('POST', `/admin/bookings/${id}/complete`); ['bks', 'dash', 'cal', 'bi', 'bell'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); await refresh(); setInv({ fresh: true }); } })}>✓ Mark event completed</button>}
        {can('payments.view') && d.booking.status === 'completed' && <><span className="badge b-completed">Completed</span><button className="btn primary" onClick={() => setInv({})}>Send invoice</button></>}</div></div>{inv && <InvoiceModal bookingId={Number(id)} justCompleted={inv.fresh} onClose={() => setInv(null)} />}<Err e={err} />
    <div className="grid2">
      <Card title="Event"><dl className="kv"><dt>Customer</dt><dd>{e.customerName} · {e.customerPhone}</dd><dt>Function</dt><dd>{label(e.functionType)}</dd><dt>Date</dt><dd>{fmtDate(d.booking.eventDate)} · {label(d.booking.slot)} ({e.eventTime})</dd><dt>Venue</dt><dd>{e.venueName}, {e.venueAddress}</dd><dt>Guests</dt><dd>{e.guests} · {label(e.foodPref)}</dd></dl></Card>
      <Card title="Menu">{d.menu.length ? <div className="ta">{d.menu.map((m: any, i: number) => <div key={i}>{m.food_type === 'veg' ? '🟢' : '🔴'} {m.name_ta}{m.quantity > 1 ? ` × ${m.quantity}` : ''}</div>)}</div> : <span className="muted">Package menu applies — see the quotation.</span>}</Card></div>
    {pl.data && <Card title="Event profitability"><div className="kpis4">
      <div><span>Booking value</span><b>{inr(pl.data.revenue)}</b></div><div><span>Received</span><b>{inr(pl.data.collected)}</b></div><div><span>Balance</span><b>{inr(pl.data.balance)}</b></div>
      <div><span>Estimated cost (planned)</span><b>{pl.data.estimatedCost != null ? inr(pl.data.estimatedCost) : 'Not set'}</b></div><div><span>Actual expenses (recorded)</span><b>{inr(pl.data.actualCost)}</b></div>
      <div><span>Actual profit</span><b className={pl.data.actualProfit < 0 ? 'dn' : 'up'}>{inr(pl.data.actualProfit)} · {pl.data.margin}%</b></div></div>
      {pl.data.expectedProfit != null && <p className="muted small">Expected profit {inr(pl.data.expectedProfit)} · cost variance {pl.data.costVariance > 0 ? '+' : ''}{inr(pl.data.costVariance)} against plan.</p>}
      {can('expenses.manage') && <div className="row wrap mb"><input type="number" min="0" placeholder="Estimated cost (₹)" value={est ?? (pl.data.estimatedCost ?? '')} onChange={(x) => setEst(x.target.value)} style={{ maxWidth: 200 }} />
        <button className="btn" disabled={est === null} onClick={() => run(async () => { await api('PUT', `/admin/bookings/${id}/estimate`, { estimatedCost: est === '' ? null : Number(est) }); setEst(null); pl.refetch(); })}>Save estimate</button><Link className="btn ghost" to="/expenses?new=1">Add expense</Link></div>}
      {pl.data.expenses.length > 0 && <div className="tablewrap"><table><thead><tr><th>Date</th><th>Category</th><th>Vendor</th><th className="r">Amount</th></tr></thead><tbody>{pl.data.expenses.map((e: any) => <tr key={e.id}><td>{fmtDate(e.spent_on)}</td><td>{label(e.category)}</td><td>{e.vendor ?? '—'}</td><td className="r">{inr(e.amount)}</td></tr>)}</tbody></table></div>}</Card>}
    <Card title="Tasks">
      {manage && <div className="filters f4 mb"><input placeholder="New task, e.g. Load vessels" value={t.title} maxLength={160} onChange={(x) => setT({ ...t, title: x.target.value })} /><input type="date" value={t.dueDate} onChange={(x) => setT({ ...t, dueDate: x.target.value })} />
        <select value={t.assignedTo} onChange={(x) => setT({ ...t, assignedTo: x.target.value })}><option value="">Unassigned</option>{(staff.data ?? []).filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name} · {label(s.role)}</option>)}</select>
        <button className="btn primary" disabled={t.title.trim().length < 2} onClick={() => run(async () => { await api('POST', `/admin/bookings/${id}/tasks`, { title: t.title.trim(), dueDate: t.dueDate || null, assignedTo: t.assignedTo ? Number(t.assignedTo) : null }); setT({ title: '', dueDate: '', assignedTo: '' }); refresh(); })}>Add</button></div>}
      {!d.tasks.length ? <Empty>No tasks yet.</Empty> : <div className="tablewrap"><table><thead><tr><th>Task</th><th>Assigned</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>
        {d.tasks.map((k: any) => <tr key={k.id}><td style={k.status === 'done' ? { textDecoration: 'line-through', opacity: .6 } : undefined}>{k.title}</td><td>{k.assignee_name ?? '—'}</td><td>{fmtDate(k.due_date)}</td>
          <td><select value={k.status} onChange={(x) => run(async () => { await api('PATCH', `/admin/tasks/${k.id}`, { status: x.target.value }); refresh(); })}><option value="todo">To do</option><option value="doing">In progress</option><option value="done">Done</option></select></td>
          <td>{manage && <button className="btn ghost" onClick={() => run(async () => { await api('DELETE', `/admin/tasks/${k.id}`); refresh(); })}>Remove</button>}</td></tr>)}</tbody></table></div>}</Card>
    <Card title="Notes for the team">{manage ? <><textarea rows={4} maxLength={5000} value={notes ?? d.booking.workspaceNotes ?? ''} onChange={(x) => setNotes(x.target.value)} placeholder="Gate timings, contact at venue, special instructions…" />
      <div className="row"><button className="btn primary" disabled={notes === null} onClick={() => run(async () => { await api('PUT', `/admin/bookings/${id}/workspace-notes`, { notes }); setNotes(null); refresh(); })}>Save notes</button></div></> : <div style={{ whiteSpace: 'pre-wrap' }}>{d.booking.workspaceNotes || <span className="muted">No notes.</span>}</div>}</Card>
  </div>;
}
