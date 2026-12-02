import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FONT, T, fmtDate, get, inr, label, send, useAct } from '../kit';
import { useAuth } from '../../store/auth';
import { AdminPage, useCan, useGo } from '../Shell';
import { AlertBox, Badge, B, Between, Btn, Chips, Empty, Err, Field, H1, H4, Input, Kpis, Loading, Muted, Rec, Row, Select, Sheet, Tx } from '../ui';

const FILTERS: [string, string][] = [['all', 'All'], ['active', 'Active'], ['overdue', 'Overdue'], ['repeat', 'Repeat'], ['new', 'New · 30d'], ['inactive30', 'Inactive · 30d'], ['blocked', 'Blocked']];
const SORTS: [string, string][] = [['recent', 'Newest first'], ['business', 'Most business'], ['overdue', 'Most overdue'], ['seen', 'Recently active'], ['name', 'Name A–Z']];
const ago = (d?: string | null) => { if (!d) return 'Never'; const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5); return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`; };
const moneyTone = (n: number): 'dn' | null => n > 0 ? 'dn' : null;

function Controls({ c, onDone }: { c: any; onDone: () => void }) {
  const qc = useQueryClient(); const { busy, err, run } = useAct();
  const [msg, setMsg] = useState(''); const [temp, setTemp] = useState(''); const [pw, setPw] = useState('');
  const [edit, setEdit] = useState({ name: c.name ?? '', email: c.email ?? '', phone: c.phone ?? '', username: c.username ?? '' });
  const act = async (f: () => Promise<any>, ok: string) => {
    setMsg(''); const r = await run(f);
    if (r !== undefined) { setMsg(ok); onDone(); qc.invalidateQueries({ queryKey: ['crm', c.id] }); }
    return r;
  };
  const account = async (path: string, body?: unknown, ok = 'Done.') => act(() => send('POST', `/admin/crm/${c.id}/${path}`, body), ok);
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 8 }}>
      <H4>Reset password</H4>
      <Muted>Leave blank to create a temporary password. This signs the customer out on all devices.</Muted>
      <Input value={pw} onChangeText={setPw} autoCapitalize="none" secureTextEntry placeholder="New password (8 characters minimum)" />
      <Btn kind="primary" title={pw ? 'Set password' : 'Create temporary password'} disabled={busy || (!!pw && pw.length < 8)} onPress={async () => {
        const r = await act(() => send('POST', `/admin/crm/${c.id}/reset-password`, pw ? { newPassword: pw } : {}), pw ? 'Password changed.' : 'Temporary password created.');
        if (r) { setTemp(r.password ?? ''); setPw(''); }
      }} />
      {!!temp && <AlertBox kind="ok"><View style={{ gap: 4 }}><B>Temporary password (shown once)</B><Text selectable style={{ fontFamily: FONT.bold, fontSize: 18, color: T.g1 }}>{temp}</Text><Muted>Share it privately and ask the customer to change it.</Muted></View></AlertBox>}
    </View>

    <View style={{ gap: 8 }}>
      <H4>Login details</H4>
      <Muted>The mobile number is the login name. Changing the phone or username ends existing sessions.</Muted>
      <Field l="Name"><Input value={edit.name} onChangeText={(name) => setEdit({ ...edit, name })} /></Field>
      <Field l="Mobile number"><Input value={edit.phone} onChangeText={(phone) => setEdit({ ...edit, phone: phone.replace(/\D/g, '').slice(0, 10) })} keyboardType="phone-pad" maxLength={10} /></Field>
      <Field l="Username (optional)"><Input value={edit.username} onChangeText={(username) => setEdit({ ...edit, username })} autoCapitalize="none" placeholder="e.g. arun.kumar" /></Field>
      <Field l="E-mail"><Input value={edit.email} onChangeText={(email) => setEdit({ ...edit, email })} keyboardType="email-address" autoCapitalize="none" /></Field>
      <Btn kind="primary" title="Save login details" disabled={busy} onPress={() => {
        const patch: Record<string, string> = {};
        if (edit.name !== c.name) patch.name = edit.name;
        if (edit.phone !== c.phone) patch.phone = edit.phone;
        if (edit.username !== (c.username ?? '')) patch.username = edit.username;
        if (edit.email !== (c.email ?? '')) patch.email = edit.email;
        if (!Object.keys(patch).length) { setMsg('No changes to save.'); return; }
        void act(() => send('PATCH', `/admin/crm/${c.id}`, patch), 'Login details saved.');
      }} />
    </View>

    <View style={{ gap: 8 }}>
      <H4>Account access</H4>
      {c.active
        ? <Btn kind="danger" title="Block account" disabled={busy} onPress={() => Alert.alert('Block this customer?', 'They will be signed out and will no longer be able to log in.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Block account', style: 'destructive', onPress: () => { void account('active', { active: false }, 'Account blocked.'); } }])} />
        : <Btn kind="primary" title="Activate account" disabled={busy} onPress={() => { void account('active', { active: true }, 'Account activated.'); }} />}
      <Row wrap>
        <Btn title="Clear login lock" disabled={busy} onPress={() => { void account('unlock', undefined, 'Login lock cleared.'); }} />
        <Btn title="Sign out everywhere" disabled={busy} onPress={() => { void account('sign-out', undefined, 'All customer sessions signed out.'); }} />
      </Row>
      <Muted>{c.open_sessions ?? 0} open session{c.open_sessions === 1 ? '' : 's'}{c.locked_until && new Date(c.locked_until) > new Date() ? ' · locked after failed attempts' : ''}</Muted>
    </View>
    <Err e={err} />{!!msg && <AlertBox kind="ok">{msg}</AlertBox>}
  </View>;
}

function Detail({ id, onClose }: { id: number; onClose: () => void }) {
  const qc = useQueryClient(); const can = useCan(); const role = useAuth((s) => s.user?.role); const go = useGo();
  const { busy, err, run } = useAct(); const [note, setNote] = useState(''); const [tab, setTab] = useState('history');
  const q = useQuery({ queryKey: ['crm', id], queryFn: () => get(`/admin/crm/${id}`) });
  const notes = useQuery({ queryKey: ['cust', id], queryFn: () => get(`/admin/customers/${id}`) });
  const c = q.data; const t = c?.totals;
  const canControl = can('crm.manage') && ['super_admin', 'admin'].includes(role ?? '');
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['crm', id] }); qc.invalidateQueries({ queryKey: ['crmlist'] });
    qc.invalidateQueries({ queryKey: ['crmsum'] }); qc.invalidateQueries({ queryKey: ['cust', id] });
  };
  return <Sheet title={c ? `${c.name} · ${c.phone}` : 'Customer'} onClose={onClose}>
    {q.isLoading ? <Loading /> : q.error ? <Err e={q.error} /> : <View style={{ gap: 10 }}>
      <Muted>{c.email || 'No e-mail'}{c.username ? ` · @${c.username}` : ''} · Joined {fmtDate(c.created_at)} · Last seen {ago(c.last_seen)} · {c.active ? 'Active account' : 'Blocked account'}</Muted>
      <Kpis items={[
        ['Business', inr(t.business)], ['Paid', inr(t.paid), 'up'], ['Balance due', inr(t.due), moneyTone(t.due)], ['Overdue', inr(t.overdue), moneyTone(t.overdue)],
        ['Bookings', t.bookings], ['Requests', t.requests],
      ]} />
      <Chips items={[['history', 'History'], ['payments', 'Payments'], ['notes', 'Notes'], ...(canControl ? [['controls', 'Controls'] as [string, string]] : [])]} value={tab} onChange={setTab} />

      {tab === 'history' && <>
        <H4>Bookings ({c.bookings.length})</H4>
        {c.bookings.length ? c.bookings.map((b: any) => <Rec key={b.id} onPress={() => { onClose(); go(`/requests/${b.request_id}`); }}>
          <Between><B>{b.booking_no}</B><Badge s={b.status} /></Between>
          <Muted>{label(b.function_type)} · {b.guest_count} guests · {fmtDate(b.event_date)} · {label(b.slot)}</Muted>
          <Between><Muted>Value {inr(b.total)} · Paid {inr(b.paid)}</Muted><B style={{ color: b.overdue ? T.dn : T.ink }}>{b.overdue ? `Overdue ${inr(b.balance)}` : `Due ${inr(b.balance)}`}</B></Between>
        </Rec>) : <Empty>No bookings yet.</Empty>}
        <H4>Requests ({c.requests.length})</H4>
        {c.requests.length ? c.requests.map((r: any) => <Rec key={r.id} onPress={() => { onClose(); go(`/requests/${r.id}`); }}>
          <Between><B>{r.request_no}</B><Badge s={r.status} /></Between><Muted>{label(r.function_type)} · {fmtDate(r.event_date)} · {r.guest_count} guests</Muted>
        </Rec>) : <Empty>No requests yet.</Empty>}
        <H4>Recent account activity</H4>
        {c.activity.length ? c.activity.map((a: any, i: number) => <Muted key={`${a.action}-${i}`}>{label(a.action.replace('crm.', 'admin ').replace('.', ' '))} · {new Date(a.created_at).toLocaleString('en-IN')}</Muted>) : <Empty>No account activity recorded.</Empty>}
      </>}

      {tab === 'payments' && (c.payments.length ? c.payments.map((p: any) => <Rec key={p.id}>
        <Between><B>{p.receipt_no}</B><B>{inr(p.amount)}</B></Between><Muted>{fmtDate(p.paid_on)} · {p.booking_no} · {label(p.method)}{p.status === 'void' ? ' · voided' : ''}</Muted>
      </Rec>) : <Empty>No payments yet.</Empty>)}

      {tab === 'notes' && <>
        <H4>Feedback</H4>
        {notes.data?.feedback?.length ? notes.data.feedback.map((f: any) => <Muted key={f.id}>{f.booking_no}: {'★'.repeat(f.rating)}{f.comment ? ` — ${f.comment}` : ''}</Muted>) : <Empty>No feedback yet.</Empty>}
        <H4>Private staff notes</H4>
        {notes.isLoading ? <Loading /> : notes.error ? <Err e={notes.error} /> : (notes.data?.notes ?? []).map((x: any) => <Rec key={x.id}><Tx>{x.note}</Tx><Muted>{new Date(x.createdAt).toLocaleString('en-IN')}</Muted></Rec>)}
        {can('crm.manage') && <>
          <Input multiline placeholder="Add a private note…" value={note} onChangeText={setNote} />
          <Err e={err} /><Btn title="Add note" disabled={busy || !note.trim()} onPress={async () => {
            if (await run(() => send('POST', `/admin/customers/${id}/notes`, { note: note.trim() }))) { setNote(''); qc.invalidateQueries({ queryKey: ['cust', id] }); }
          }} />
        </>}
      </>}

      {tab === 'controls' && canControl && <Controls c={c} onDone={refresh} />}
    </View>}
  </Sheet>;
}

export default function Customers() {
  const [q, setQ] = useState(''); const [status, setStatus] = useState('all'); const [sort, setSort] = useState('recent'); const [open, setOpen] = useState<number | null>(null);
  const summary = useQuery({ queryKey: ['crmsum'], queryFn: () => get('/admin/crm/summary') });
  const r = useQuery({ queryKey: ['crmlist', q, status, sort], queryFn: () => get<any[]>(`/admin/crm/list?status=${status}&sort=${sort}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`) });
  const d = summary.data;
  return <AdminPage perm="crm.view" onRefresh={() => { void summary.refetch(); void r.refetch(); }} refreshing={summary.isRefetching || r.isRefetching}>
    <H1>Customers</H1>
    {summary.isLoading ? <Loading /> : summary.error ? <Err e={summary.error} /> : d && <Kpis items={[
      ['Total customers', d.total], ['Active · 30 days', d.active_30d, 'up'], ['Active · 7 days', d.active_7d], ['New this month', d.new_this_month, 'up'],
      ['Repeat customers', d.repeat_customers], ['Blocked accounts', d.blocked, d.blocked ? 'dn' : null],
      ['Total business', inr(d.business)], ['Collected', inr(d.collected), 'up'], ['Balance due', inr(d.due), moneyTone(d.due)],
      [`Overdue · ${d.with_overdue} customers`, inr(d.overdue), moneyTone(d.overdue)],
    ]} />}
    <Input placeholder="Search name, mobile, username or e-mail…" value={q} onChangeText={setQ} autoCapitalize="none" />
    <Field l="Sort customers">
      <Select title="Sort customers" value={sort} options={SORTS} onChange={setSort} />
    </Field>
    <Chips items={FILTERS} value={status} onChange={setStatus} />
    {r.isLoading ? <Loading /> : r.error ? <Err e={r.error} /> : !r.data?.length ? <Empty>{q || status !== 'all' ? 'No customer matches these filters.' : 'No customers yet.'}</Empty> :
      r.data.map((c) => <Rec key={c.id} onPress={() => setOpen(c.id)}>
        <Between><B>{c.name}</B><Badge s={c.active ? 'approved' : 'cancelled'} /></Between>
        <Between><Muted>{c.phone}{c.username ? ` · @${c.username}` : ''}</Muted><Muted>Last seen {ago(c.last_seen)}</Muted></Between>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Muted>{c.requests} requests</Muted><Muted>{c.bookings} bookings</Muted><Muted>Business {inr(c.business)}</Muted><Muted>Paid {inr(c.paid)}</Muted><Muted>Due {inr(c.due)}</Muted>
          {c.overdue > 0 && <Muted style={{ color: T.dn }}>Overdue {inr(c.overdue)}</Muted>}
        </View>
      </Rec>)}
    <Muted>Business counts confirmed or completed booking value. Overdue is unpaid balance on past events.</Muted>
    {open !== null && <Detail id={open} onClose={() => setOpen(null)} />}
  </AdminPage>;
}
