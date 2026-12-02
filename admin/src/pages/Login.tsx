import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { goHome, get, api } from '../api';
import { Err, useAct } from '../ui';
export default function Login() {
  const { me, signIn } = useAuth(); const [phone, setPhone] = useState(''); const [pw, setPw] = useState(''); const { busy, err, run } = useAct();
  const [setup, setSetup] = useState(false); const [f, setF] = useState({ name: '', phone: '', username: '', password: '', confirm: '' });
  useEffect(() => { get('/auth/setup-status').then((r) => setSetup(!!r.needsSetup)).catch(() => {}); }, []);
  if (me) return <Navigate to="/" replace />;
  if (setup) { const bad = f.password !== f.confirm; const up = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });
    return <div className="center mesh"><form className="login card" onSubmit={(e) => { e.preventDefault(); run(async () => { const u = f.username.trim().toLowerCase(); await api('POST', '/auth/setup', { name: f.name.trim(), phone: f.phone.trim(), username: u, password: f.password }); await signIn(u, f.password); }); }}>
      <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Kannan A to Z Catering" /><h2>Set up your admin account</h2><p className="muted small" style={{ textAlign: 'center', margin: '-4px 0 6px' }}>No admin exists yet. Create the Super Admin to start using the portal.</p>
      <label className="field"><span>Your name</span><input value={f.name} onChange={up('name')} required /></label>
      <label className="field"><span>Mobile number</span><input inputMode="numeric" maxLength={10} value={f.phone} onChange={up('phone')} placeholder="10-digit mobile" required /></label>
      <label className="field"><span>Username</span><input autoComplete="username" value={f.username} onChange={up('username')} placeholder="e.g. admin" required /></label>
      <label className="field"><span>Password (10+ characters)</span><input type="password" autoComplete="new-password" minLength={10} value={f.password} onChange={up('password')} required /></label>
      <label className="field"><span>Confirm password</span><input type="password" autoComplete="new-password" value={f.confirm} onChange={up('confirm')} required /></label>
      {bad && f.confirm && <div className="alert err">The passwords do not match.</div>}
      <Err e={err} /><button className="btn primary" disabled={busy || bad}>{busy ? 'Creating…' : 'Create admin account'}</button></form></div>; }
  return <div className="center mesh"><form className="login card" onSubmit={(e) => { e.preventDefault(); run(() => signIn(phone.trim(), pw)); }}>
    <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Kannan A to Z Catering" /><h2>Welcome back</h2><p className="muted small" style={{ textAlign: "center", margin: "-4px 0 6px" }}>Sign in to the admin portal</p>
    <label className="field"><span>Username or mobile number</span><input autoComplete="username" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. admin" required /></label>
    <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
    <Err e={err} /><button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    <p className="muted small">Customer? <a href="#" onClick={(e) => { e.preventDefault(); goHome(); }}>Get the mobile app</a>.</p></form></div>;
}
