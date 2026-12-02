import { useState } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { get, label, send, useAct } from '../kit';
import { B, Between, Btn, Card, Empty, Err, Field, H1, Input, Loading, Muted, Rec, Select } from '../ui';
import { AdminPage } from '../Shell';
const ROLES = ['super_admin', 'admin', 'booking_manager', 'accounts_manager', 'event_supervisor', 'staff'];
export default function Staff() {
  const qc = useQueryClient(); const q = useQuery({ queryKey: ['staff'], queryFn: () => get<any[]>('/admin/staff') }); const { busy, err, run } = useAct();
  const [f, setF] = useState({ name: '', phone: '', password: '', role: 'booking_manager' });
  const reload = () => qc.invalidateQueries({ queryKey: ['staff'] });
  return <AdminPage perm="staff.manage" form onRefresh={() => q.refetch()} refreshing={q.isRefetching}><H1>Staff</H1>
    <Card title="Add staff account"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <Field l="Name"><Input value={f.name} onChangeText={(x) => setF({ ...f, name: x })} /></Field>
      <Field l="Mobile"><Input keyboardType="number-pad" value={f.phone} onChangeText={(x) => setF({ ...f, phone: x })} /></Field>
      <Field l="Temporary password (min 10 chars)"><Input secureTextEntry autoComplete="new-password" value={f.password} onChangeText={(x) => setF({ ...f, password: x })} /></Field>
      <Field l="Role"><Select value={f.role} onChange={(x) => setF({ ...f, role: x })} options={ROLES.map((r) => [r, label(r)])} /></Field></View><Err e={err} />
      <Btn kind="primary" title="Create account" disabled={busy} onPress={async () => { if (await run(() => send('POST', '/admin/staff', f))) { setF({ name: '', phone: '', password: '', role: 'booking_manager' }); reload(); } }} /></Card>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : !q.data?.length ? <Empty>No staff.</Empty> : q.data.map((u) => <Rec key={u.id} dim={!u.active}>
      <Between><B>{u.name}</B><Muted>{u.phone}</Muted></Between>
      <Select title="Role" value={u.role} onChange={(x) => run(async () => { await send('PATCH', `/admin/staff/${u.id}`, { role: x }); reload(); })} options={ROLES.map((r) => [r, label(r)])} />
      <Btn small kind={u.active ? 'ghost' : 'default'} title={u.active ? 'Active — disable' : 'Disabled — enable'} onPress={() => run(async () => { await send('PATCH', `/admin/staff/${u.id}`, { active: !u.active }); reload(); })} /></Rec>)}
  </AdminPage>;
}
