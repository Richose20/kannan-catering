import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get, fmtDate, label, setTokens, download } from '../api';
import { useAuth } from '../auth';
import { Card, Empty, Err, Field, Loading, SLOTS, useAct } from '../ui';
function SlotRow({ s, edit }: { s: any; edit: boolean }) {
  const qc = useQueryClient(); const [f, setF] = useState({ label: s.label, startTime: s.startTime, endTime: s.endTime, maxEvents: s.maxEvents, active: s.active }); const { busy, err, run } = useAct(); const [ok, setOk] = useState(false);
  return <div className="subcard"><b>{label(s.slot)}</b><div className="form3"><Field l="Label"><input disabled={!edit} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
    <Field l="Start"><input disabled={!edit} type="time" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></Field><Field l="End"><input disabled={!edit} type="time" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></Field>
    <Field l="Max events per slot"><input disabled={!edit} type="number" min={1} max={10} value={f.maxEvents} onChange={(e) => setF({ ...f, maxEvents: Number(e.target.value) })} /></Field>
    <label className="check"><input disabled={!edit} type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active (bookable)</label></div>
    <Err e={err} />{ok && <div className="alert ok">Saved.</div>}{edit && <button className="btn primary" disabled={busy} onClick={async () => { setOk(false); if (await run(() => api('PUT', `/admin/settings/slots/${s.slot}`, f))) { setOk(true); qc.invalidateQueries({ queryKey: ['slots'] }); qc.invalidateQueries({ queryKey: ['cal'] }); } }}>Save</button>}</div>;
}
function AccountCard() {
  const { me } = useAuth(); const { busy, err, run } = useAct(); const [ok, setOk] = useState('');
  const [f, setF] = useState({ currentPassword: '', username: '', newPassword: '', confirm: '' });
  const mismatch = f.newPassword !== '' && f.newPassword !== f.confirm;
  const save = async () => { setOk('');
    const b: any = { currentPassword: f.currentPassword }; if (f.username.trim()) b.username = f.username.trim(); if (f.newPassword) b.newPassword = f.newPassword;
    if (await run(async () => { const r = await api('PATCH', '/auth/account', b); setTokens({ access: r.accessToken, refresh: r.refreshToken }); return true; })) { setOk(b.newPassword ? 'Password updated. Other devices were signed out.' : 'Username updated.'); setF({ currentPassword: '', username: '', newPassword: '', confirm: '' }); } };
  return <Card title="My account">
    <p className="muted small">Signed in as <b>{me?.name ?? 'staff'}</b> · username <b>{me?.username ?? 'not set'}</b>{me?.phone ? ` · mobile ${me.phone}` : ''}. You can sign in with either.</p>
    <div className="form3"><Field l="New username (optional)"><input autoComplete="off" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} placeholder="e.g. kannan.admin" /></Field>
      <Field l="New password (optional, 10+ characters)"><input type="password" autoComplete="new-password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></Field>
      <Field l="Confirm new password"><input type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field></div>
    <Field l="Current password (required to save changes)"><input type="password" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></Field>
    {mismatch && <div className="alert err">The new passwords do not match.</div>}<Err e={err} />{ok && <div className="alert ok">{ok}</div>}
    <button className="btn primary" disabled={busy || mismatch || !f.currentPassword || (!f.username.trim() && !f.newPassword)} onClick={save}>Save changes</button></Card>;
}
function BusinessCard() {
  const { can } = useAuth(); const edit = can('settings.manage'); const qc = useQueryClient(); const { busy, err, run } = useAct(); const [ok, setOk] = useState(false);
  const q = useQuery({ queryKey: ['business'], queryFn: () => get<any>('/admin/settings/business') });
  const [f, setF] = useState<any>(null); const v = f ?? q.data; if (q.isLoading) return <Card title="Business profile"><Loading /></Card>; if (!v) return <Card title="Business profile"><Err e={q.error} /></Card>;
  const set = (k: string) => (e: any) => { setOk(false); setF({ ...v, [k]: e.target.value }); };
  const I = (k: string, l: string, ph = '') => <Field l={l}><input disabled={!edit} value={v[k] ?? ''} onChange={set(k)} placeholder={ph} /></Field>;
  const T = (k: string, l: string) => <Field l={l}><textarea disabled={!edit} rows={2} value={v[k] ?? ''} onChange={set(k)} /></Field>;
  const contact = [v.phone && `Phone: ${v.phone}`, v.whatsapp && `WhatsApp: ${v.whatsapp}`, v.email, v.website].filter(Boolean).join(' • '), ids = [v.gstin && `GSTIN: ${v.gstin}`, v.fssai && `FSSAI: ${v.fssai}`].filter(Boolean).join(' • ');
  return <Card title="Business profile — quotation & invoice header">
    <p className="muted small">These details are printed at the top of every <b>quotation</b>, <b>invoice</b> and <b>payment receipt</b>, next to the Kannan A to Z logo. Update them here and the next PDF uses them.</p>
    <div className="bizprev"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="Kannan A to Z Catering logo" /><div><b>{v.name || 'Business name'}</b>{v.tagline && <div className="small gold">{v.tagline}</div>}{v.address && <div className="small">{v.address}</div>}{contact && <div className="small">{contact}</div>}{ids && <div className="small">{ids}</div>}</div></div>
    <div className="form3">{I('name', 'Business name')}{I('tagline', 'Tagline')}{I('address', 'Address')}{I('phone', 'Phone')}{I('whatsapp', 'WhatsApp number')}{I('email', 'E-mail')}{I('website', 'Website')}{I('gstin', 'GSTIN (optional)')}{I('fssai', 'FSSAI licence no.')}</div>
    <h4>Payment details shown on invoices</h4>
    <div className="form3">{I('bankName', 'Bank name')}{I('accountName', 'Account holder name')}{I('accountNo', 'Account number')}{I('ifsc', 'IFSC')}{I('upi', 'UPI ID', 'name@bank')}</div>
    <div className="grid2">{T('invoiceNotes', 'Invoice note')}{T('invoiceTerms', 'Invoice terms')}</div>{T('quotationFooter', 'Quotation footer note (optional)')}
    <Err e={err} />{ok && <div className="alert ok">Saved — new quotations, invoices and receipts will use this header.</div>}
    {edit ? <button className="btn primary" disabled={busy || !f} onClick={async () => { if (await run(async () => { const r = await api('PUT', '/admin/settings/business', f); qc.setQueryData(['business'], r); setF(null); return true; })) setOk(true); }}>Save business profile</button> : <p className="muted small">Only an Admin can change these details.</p>}
  </Card>;
}
function FactoryReset() {
  const { me } = useAuth(); const { busy, err, run } = useAct(); const [open, setOpen] = useState(false); const [phrase, setPhrase] = useState(''); const [pw, setPw] = useState(''); const [saved, setSaved] = useState(false);
  const sum = useQuery({ queryKey: ['sys-summary'], queryFn: () => get('/admin/system/summary'), enabled: open });
  if (me?.role !== 'super_admin') return null;
  const need = sum.data?.phrase ?? 'FACTORY RESET'; const day = new Date().toISOString().slice(0, 10);
  const backup = () => run(async () => { await download('/admin/reports/customers?format=xlsx', `kannan-customers-backup-${day}.xlsx`); await download(`/admin/reports/revenue?from=2000-01-01&to=2099-12-31&format=xlsx`, `kannan-bookings-backup-${day}.xlsx`); setSaved(true); });
  const reset = () => run(async () => { await api('POST', '/admin/system/factory-reset', { confirm: phrase, password: pw }); setTokens(null); try { sessionStorage.clear(); } catch { /* ignore */ } const w = window as any; if (w.__portalHome) w.__portalHome(); else window.location.reload(); });
  return <Card title="Factory reset">
    <div className="reset-zone" style={{ padding: 14, borderRadius: 14 }}>
      <p className="small"><b>Erase everything and start fresh.</b> This permanently deletes all <b>customer accounts, admin and staff accounts</b>, requests, quotations, bookings, payments, expenses, notifications and activity logs. Your <b>menu, packages and time-slot settings are kept</b>. After the reset the portal asks you to create a new admin account.</p>
      {!open ? <button className="btn danger" onClick={() => setOpen(true)}>Factory reset…</button> : <>
        {sum.data && <div className="alert info small">This will delete {sum.data.customers} customers, {sum.data.staff} admin/staff accounts, {sum.data.requests} requests, {sum.data.bookings} bookings, {sum.data.payments} payments and {sum.data.expenses} expenses.</div>}
        <div className="row wrap"><button className="btn" disabled={busy} onClick={backup}>⬇ Download backup first (Excel)</button>{saved && <span className="muted small">Backup downloaded.</span>}</div>
        <Field l={`Type ${need} to confirm`}><input autoComplete="off" value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder={need} /></Field>
        <Field l="Your password"><input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <Err e={err} />
        <div className="row"><button className="btn danger" disabled={busy || phrase !== need || !pw} onClick={reset}>{busy ? 'Erasing…' : 'Erase everything'}</button><button className="btn" onClick={() => { setOpen(false); setPhrase(''); setPw(''); }}>Cancel</button></div></>}
    </div></Card>;
}
export default function Settings() {
  const { can } = useAuth(); const edit = can('settings.manage'); const qc = useQueryClient(); const { busy, err, run } = useAct();
  const slots = useQuery({ queryKey: ['slots'], queryFn: () => get<any[]>('/admin/settings/slots') }); const bl = useQuery({ queryKey: ['blocked'], queryFn: () => get<any[]>('/admin/settings/blocked-dates') });
  const [d, setD] = useState(''); const [sl, setSl] = useState(''); const [reason, setReason] = useState('');
  const refresh = () => { qc.invalidateQueries({ queryKey: ['blocked'] }); qc.invalidateQueries({ queryKey: ['cal'] }); };
  return <div className="stack"><h1>Settings</h1>
    <BusinessCard />
    <AccountCard />
    <FactoryReset />
    <Card title="Event time slots">{slots.isLoading ? <Loading /> : slots.error ? <Err e={slots.error} /> : slots.data?.map((s) => <SlotRow key={s.slot + JSON.stringify(s)} s={s} edit={edit} />)}{!edit && <p className="muted small">Only Admin and Super Admin can change slot settings.</p>}</Card>
    <Card title="Blocked dates">{edit && <div className="filters"><input type="date" value={d} onChange={(e) => setD(e.target.value)} /><select value={sl} onChange={(e) => setSl(e.target.value)}><option value="">Whole day</option>{SLOTS.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select><input placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <button className="btn primary" disabled={busy || !d} onClick={async () => { if (await run(() => api('POST', '/admin/settings/blocked-dates', { date: d, slot: sl || null, reason: reason || undefined }))) { setD(''); setReason(''); refresh(); } }}>Block</button></div>}<Err e={err} />
      {bl.isLoading ? <Loading /> : !bl.data?.length ? <Empty>No blocked dates.</Empty> : <div className="tablewrap"><table><thead><tr><th>Date</th><th>Slot</th><th>Reason</th><th></th></tr></thead><tbody>{bl.data.map((b) => <tr key={b.id}><td>{fmtDate(b.date)}</td><td>{b.slot ? label(b.slot) : 'Whole day'}</td><td>{b.reason || '—'}</td><td>{edit && <button className="btn ghost" onClick={() => run(async () => { await api('DELETE', `/admin/settings/blocked-dates/${b.id}`); refresh(); })}>Unblock</button>}</td></tr>)}</tbody></table></div>}</Card></div>;
}
