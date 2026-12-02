import { useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../store/auth';
import { setTokens, storage } from '../../lib/api';
import { SLOTS, T, fmtDate, get, label, send, useAct } from '../kit';
import { AlertBox, B, Between, Btn, Card, Check, DateInput, Empty, Err, Field, H1, H4, Input, Loading, Muted, Rec, Row, Select, Tx } from '../ui';
import { AdminPage, useCan } from '../Shell';

function SlotRow({ s, edit }: { s: any; edit: boolean }) {
  const qc = useQueryClient(); const [f, setF] = useState({ label: s.label, startTime: s.startTime, endTime: s.endTime, maxEvents: s.maxEvents, active: s.active }); const { busy, err, run } = useAct(); const [ok, setOk] = useState(false);
  return <View style={{ backgroundColor: T.kpi, borderRadius: 14, padding: 12, gap: 8 }}><B style={{ color: T.g1 }}>{label(s.slot)}</B>
    <Field l="Label"><Input editable={edit} value={f.label} onChangeText={(x) => setF({ ...f, label: x })} /></Field>
    <Row><Field l="Start"><DateInput mode="time" disabled={!edit} value={f.startTime} onChange={(x) => setF({ ...f, startTime: x })} /></Field><Field l="End"><DateInput mode="time" disabled={!edit} value={f.endTime} onChange={(x) => setF({ ...f, endTime: x })} /></Field></Row>
    <Field l="Max events per slot"><Input editable={edit} keyboardType="number-pad" value={String(f.maxEvents)} onChangeText={(x) => setF({ ...f, maxEvents: Number(x) || 0 })} /></Field>
    <Check disabled={!edit} l="Active (bookable)" value={f.active} onChange={(v) => setF({ ...f, active: v })} />
    <Err e={err} />{ok && <AlertBox kind="ok">Saved.</AlertBox>}{edit && <Btn kind="primary" title="Save" disabled={busy} onPress={async () => { setOk(false); if (await run(() => send('PUT', `/admin/settings/slots/${s.slot}`, f))) { setOk(true); qc.invalidateQueries({ queryKey: ['slots'] }); qc.invalidateQueries({ queryKey: ['cal'] }); } }} />}</View>;
}
function AccountCard() {
  const me: any = useAuth((s) => s.user); const { busy, err, run } = useAct(); const [ok, setOk] = useState('');
  const [f, setF] = useState({ currentPassword: '', username: '', newPassword: '', confirm: '' });
  const mismatch = f.newPassword !== '' && f.newPassword !== f.confirm;
  const save = async () => { setOk('');
    const b: any = { currentPassword: f.currentPassword }; if (f.username.trim()) b.username = f.username.trim(); if (f.newPassword) b.newPassword = f.newPassword;
    if (await run(async () => { const r: any = await send('PATCH', '/auth/account', b); const t = { access: r.accessToken, refresh: r.refreshToken }; setTokens(t); await storage.set('kannan.tokens', JSON.stringify(t)); return true; })) { setOk(b.newPassword ? 'Password updated. Other devices were signed out.' : 'Username updated.'); setF({ currentPassword: '', username: '', newPassword: '', confirm: '' }); } };
  return <Card title="My account">
    <Muted>Signed in as {me?.name ?? 'staff'} · username {me?.username ?? 'not set'}{me?.phone ? ` · mobile ${me.phone}` : ''}. You can sign in with either.</Muted>
    <Field l="New username (optional)"><Input autoCapitalize="none" autoComplete="off" value={f.username} onChangeText={(x) => setF({ ...f, username: x })} placeholder="e.g. kannan.admin" /></Field>
    <Field l="New password (optional, 10+ characters)"><Input secureTextEntry autoComplete="new-password" value={f.newPassword} onChangeText={(x) => setF({ ...f, newPassword: x })} /></Field>
    <Field l="Confirm new password"><Input secureTextEntry autoComplete="new-password" value={f.confirm} onChangeText={(x) => setF({ ...f, confirm: x })} /></Field>
    <Field l="Current password (required to save changes)"><Input secureTextEntry autoComplete="current-password" value={f.currentPassword} onChangeText={(x) => setF({ ...f, currentPassword: x })} /></Field>
    {mismatch && <AlertBox kind="err">The new passwords do not match.</AlertBox>}<Err e={err} />{!!ok && <AlertBox kind="ok">{ok}</AlertBox>}
    <Btn kind="primary" title="Save changes" disabled={busy || mismatch || !f.currentPassword || (!f.username.trim() && !f.newPassword)} onPress={save} /></Card>;
}
function BusinessCard() {
  const can = useCan(); const edit = can('settings.manage'); const qc = useQueryClient(); const { busy, err, run } = useAct(); const [ok, setOk] = useState(false);
  const q = useQuery({ queryKey: ['business'], queryFn: () => get<any>('/admin/settings/business') });
  const [f, setF] = useState<any>(null); const v = f ?? q.data;
  if (q.isLoading) return <Card title="Business profile"><Loading /></Card>; if (!v) return <Card title="Business profile"><Err e={q.error} /></Card>;
  const set = (k: string) => (x: string) => { setOk(false); setF({ ...v, [k]: x }); };
  const I = (k: string, l: string, ph = '') => <Field key={k} l={l}><Input editable={edit} value={v[k] ?? ''} onChangeText={set(k)} placeholder={ph} /></Field>;
  const TA = (k: string, l: string) => <Field key={k} l={l}><Input multiline editable={edit} value={v[k] ?? ''} onChangeText={set(k)} /></Field>;
  const contact = [v.phone && `Phone: ${v.phone}`, v.whatsapp && `WhatsApp: ${v.whatsapp}`, v.email, v.website].filter(Boolean).join(' • '), ids = [v.gstin && `GSTIN: ${v.gstin}`, v.fssai && `FSSAI: ${v.fssai}`].filter(Boolean).join(' • ');
  return <Card title="Business profile — quotation & invoice header">
    <Muted>These details are printed at the top of every quotation, invoice and payment receipt, next to the Kannan A to Z logo. Update them here and the next PDF uses them.</Muted>
    <Row style={{ alignItems: 'flex-start', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: T.line, padding: 12 }}><Image source={require('../../../assets/kannan-logo.png')} style={{ width: 56, height: 56, resizeMode: 'contain' }} accessibilityLabel="Kannan A to Z Catering logo" />
      <View style={{ flex: 1, gap: 2 }}><B>{v.name || 'Business name'}</B>{v.tagline ? <Tx s={12} style={{ color: T.gold }}>{v.tagline}</Tx> : null}{v.address ? <Tx s={12}>{v.address}</Tx> : null}{contact ? <Tx s={12}>{contact}</Tx> : null}{ids ? <Tx s={12}>{ids}</Tx> : null}</View></Row>
    {I('name', 'Business name')}{I('tagline', 'Tagline')}{I('address', 'Address')}{I('phone', 'Phone')}{I('whatsapp', 'WhatsApp number')}{I('email', 'E-mail')}{I('website', 'Website')}{I('gstin', 'GSTIN (optional)')}{I('fssai', 'FSSAI licence no.')}
    <H4>Payment details shown on invoices</H4>
    {I('bankName', 'Bank name')}{I('accountName', 'Account holder name')}{I('accountNo', 'Account number')}{I('ifsc', 'IFSC')}{I('upi', 'UPI ID', 'name@bank')}
    {TA('invoiceNotes', 'Invoice note')}{TA('invoiceTerms', 'Invoice terms')}{TA('quotationFooter', 'Quotation footer note (optional)')}
    <Err e={err} />{ok && <AlertBox kind="ok">Saved — new quotations, invoices and receipts will use this header.</AlertBox>}
    {edit ? <Btn kind="primary" title="Save business profile" disabled={busy || !f} onPress={async () => { if (await run(async () => { const r = await send('PUT', '/admin/settings/business', f); qc.setQueryData(['business'], r); setF(null); return true; })) setOk(true); }} /> : <Muted>Only an Admin can change these details.</Muted>}
  </Card>;
}
function FactoryReset() {
  const me = useAuth((s) => s.user); const logout = useAuth((s) => s.logout); const router = useRouter(); const { busy, err, run } = useAct();
  const [open, setOpen] = useState(false); const [phrase, setPhrase] = useState(''); const [pw, setPw] = useState('');
  const sum = useQuery({ queryKey: ['sys-summary'], queryFn: () => get('/admin/system/summary'), enabled: open && me?.role === 'super_admin' });
  if (me?.role !== 'super_admin') return null;
  const need = sum.data?.phrase ?? 'FACTORY RESET';
  const reset = () => run(async () => { await send('POST', '/admin/system/factory-reset', { confirm: phrase, password: pw }); await logout(); router.replace('/(auth)/login' as never); });
  return <Card title="Factory reset"><View style={{ backgroundColor: 'rgba(179,69,60,0.08)', borderWidth: 1, borderColor: 'rgba(179,69,60,0.3)', borderRadius: 14, padding: 14, gap: 10 }}>
    <Tx s={13}>Erase everything and start fresh. This permanently deletes all customer accounts, admin and staff accounts, requests, quotations, bookings, payments, expenses, notifications and activity logs. Your menu, packages and time-slot settings are kept. After the reset the portal asks you to create a new admin account.</Tx>
    {!open ? <Btn kind="danger" title="Factory reset…" onPress={() => setOpen(true)} /> : <>
      {sum.data && <AlertBox kind="info">{`This will delete ${sum.data.customers} customers, ${sum.data.staff} admin/staff accounts, ${sum.data.requests} requests, ${sum.data.bookings} bookings, ${sum.data.payments} payments and ${sum.data.expenses} expenses.`}</AlertBox>}
      <Muted>Export what you need from Reports (Customer / Revenue report, Excel) before erasing.</Muted>
      <Field l={`Type ${need} to confirm`}><Input autoCapitalize="characters" autoComplete="off" value={phrase} onChangeText={setPhrase} placeholder={need} /></Field>
      <Field l="Your password"><Input secureTextEntry autoComplete="current-password" value={pw} onChangeText={setPw} /></Field>
      <Err e={err} />
      <Row><Btn kind="danger" title={busy ? 'Erasing…' : 'Erase everything'} disabled={busy || phrase !== need || !pw} onPress={reset} /><Btn title="Cancel" onPress={() => { setOpen(false); setPhrase(''); setPw(''); }} /></Row></>}
  </View></Card>;
}
export default function Settings() {
  const can = useCan(); const edit = can('settings.manage'); const qc = useQueryClient(); const { busy, err, run } = useAct();
  const slots = useQuery({ queryKey: ['slots'], queryFn: () => get<any[]>('/admin/settings/slots') }); const bl = useQuery({ queryKey: ['blocked'], queryFn: () => get<any[]>('/admin/settings/blocked-dates') });
  const [d, setD] = useState(''); const [sl, setSl] = useState(''); const [reason, setReason] = useState('');
  const refresh = () => { qc.invalidateQueries({ queryKey: ['blocked'] }); qc.invalidateQueries({ queryKey: ['cal'] }); };
  return <AdminPage perm="calendar.view" form onRefresh={() => { slots.refetch(); bl.refetch(); }} refreshing={slots.isRefetching}><H1>Settings</H1>
    <BusinessCard /><AccountCard /><FactoryReset />
    <Card title="Event time slots">{slots.isLoading ? <Loading /> : slots.error ? <Err e={slots.error} /> : slots.data?.map((s) => <SlotRow key={s.slot + JSON.stringify(s)} s={s} edit={edit} />)}{!edit && <Muted>Only Admin and Super Admin can change slot settings.</Muted>}</Card>
    <Card title="Blocked dates">{edit && <View style={{ gap: 8 }}><DateInput value={d} onChange={setD} placeholder="Select date" />
      <Select value={sl} onChange={setSl} options={[['', 'Whole day'], ...SLOTS.map((s) => [s, label(s)] as [string, string])]} />
      <Input placeholder="Reason (optional)" value={reason} onChangeText={setReason} />
      <Btn kind="primary" title="Block" disabled={busy || !d} onPress={async () => { if (await run(() => send('POST', '/admin/settings/blocked-dates', { date: d, slot: sl || null, reason: reason || undefined }))) { setD(''); setReason(''); refresh(); } }} /></View>}<Err e={err} />
      {bl.isLoading ? <Loading /> : !bl.data?.length ? <Empty>No blocked dates.</Empty> : bl.data.map((b) => <Rec key={b.id}><Between><B>{fmtDate(b.date)}</B><Muted>{b.slot ? label(b.slot) : 'Whole day'}</Muted></Between><Muted>{b.reason || '—'}</Muted>
        {edit && <Btn small kind="ghost" title="Unblock" onPress={() => run(async () => { await send('DELETE', `/admin/settings/blocked-dates/${b.id}`); refresh(); })} />}</Rec>)}</Card>
  </AdminPage>;
}
