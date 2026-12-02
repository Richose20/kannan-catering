import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get, label } from '../api';
import { Card, Empty, Err, Field, Loading, useAct } from '../ui';
const ROLES = ['super_admin', 'admin', 'booking_manager', 'accounts_manager', 'event_supervisor', 'staff'];
export default function Staff() {
  const qc = useQueryClient(); const q = useQuery({ queryKey: ['staff'], queryFn: () => get<any[]>('/admin/staff') }); const { busy, err, run } = useAct();
  const [f, setF] = useState({ name: '', phone: '', password: '', role: 'booking_manager' });
  const reload = () => qc.invalidateQueries({ queryKey: ["staff"] });
  return <div className="stack"><h1>Staff</h1>
    <Card title="Add staff account"><div className="form3"><Field l="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field l="Mobile"><input inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      <Field l="Temporary password (min 10 chars)"><input type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <Field l="Role"><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select></Field></div><Err e={err} />
      <button className="btn primary" disabled={busy} onClick={async () => { if (await run(() => api('POST', '/admin/staff', f))) { setF({ name: '', phone: '', password: '', role: 'booking_manager' }); reload(); } }}>Create account</button></Card>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : !q.data?.length ? <Empty>No staff.</Empty> : <div className="tablewrap"><table><thead><tr><th>Name</th><th>Mobile</th><th>Role</th><th>Status</th></tr></thead><tbody>{q.data.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.phone}</td>
      <td><select value={u.role} onChange={(e) => run(async () => { await api('PATCH', `/admin/staff/${u.id}`, { role: e.target.value }); reload(); })}>{ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select></td>
      <td><button className="btn ghost" onClick={() => run(async () => { await api('PATCH', `/admin/staff/${u.id}`, { active: !u.active }); reload(); })}>{u.active ? 'Active — disable' : 'Disabled — enable'}</button></td></tr>)}</tbody></table></div>}</div>;
}
