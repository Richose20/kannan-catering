// Dev: local API. Production build served by the API itself: same origin.
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.DEV ? 'http://localhost:4000' : window.location.origin);
export const API = BASE;
/** Where the single sign-in / customer sign-up lives. */
export const goHome = () => { const w = window as any; if (w.__portalHome) w.__portalHome(); else window.location.assign((import.meta.env.VITE_PORTAL_URL as string | undefined) ?? '/'); };
type Tokens = { access: string; refresh: string };
let tokens: Tokens | null = null;
const TOK = 'kannan.tokens';   // shared with the customer app so one login works for both (same origin)
try { const s = localStorage.getItem(TOK); if (s) tokens = JSON.parse(s); } catch { /* ignore */ }
export const setTokens = (t: Tokens | null) => { tokens = t; try { t ? localStorage.setItem(TOK, JSON.stringify(t)) : localStorage.removeItem(TOK); } catch { /* ignore */ } };
export const hasTokens = () => !!tokens;
let onLogout: () => void = () => {};
export const setLogoutHandler = (f: () => void) => { onLogout = f; };
export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  if (!tokens) return false;
  refreshing ??= (async () => {
    try { const r = await fetch(BASE + '/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: tokens!.refresh }) });
      if (!r.ok) return false; const j = await r.json(); setTokens({ access: j.accessToken, refresh: j.refreshToken ?? tokens!.refresh }); return true; } catch { return false; } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}
async function raw(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const h = new Headers(init.headers); if (tokens) h.set('Authorization', 'Bearer ' + tokens.access);
  if (init.body && !(init.body instanceof FormData)) h.set('Content-Type', 'application/json');
  let r: Response;
  try { r = await fetch(BASE + path, { ...init, headers: h }); } catch { throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.'); }
  if (r.status === 401 && retry && tokens) { if (await refresh()) return raw(path, init, false); setTokens(null); onLogout(); }
  return r;
}
async function fail(r: Response): Promise<never> {
  let m = `Request failed (${r.status})`; try { const j = await r.json(); if (j.error) m = j.error; if (j.details?.length) m += ': ' + j.details.map((d: any) => d.message ?? d).join('; '); } catch { /* ignore */ }
  throw new ApiError(r.status, m);
}
export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await raw(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) await fail(r); return r.json();
}
export const get = <T = any>(p: string) => api<T>('GET', p);
export async function upload(file: File): Promise<string> {
  const fd = new FormData(); fd.append('file', file);
  const r = await raw('/admin/menu/upload', { method: 'POST', body: fd }); if (!r.ok) await fail(r); return (await r.json()).url;
}
export async function openPdf(path: string) {
  const r = await raw(path); if (!r.ok) await fail(r);
  const url = URL.createObjectURL(await r.blob()); window.open(url, '_blank'); setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export async function login(phone: string, password: string) {
  const r = await fetch(BASE + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, password }) }).catch(() => null);
  if (!r) throw new ApiError(0, 'Cannot reach the server.'); if (!r.ok) await fail(r);
  const j = await r.json(); return { user: j.user, access: j.accessToken as string, refresh: j.refreshToken as string };
}
export const imgUrl = (u?: string | null) => (!u ? null : u.startsWith('http') ? u : BASE + u);
export const inr = (n: unknown) => { const v = Number(n ?? 0); return '₹' + v.toLocaleString('en-IN', Number.isInteger(v) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
export const fmtDate = (d?: string | null) => d ? new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const label = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export async function download(path: string, filename: string) {
  const r = await raw(path); if (!r.ok) await fail(r);
  const url = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
