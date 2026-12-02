// Shared admin tokens + helpers, ported from the uploaded admin (luxe.css / styles.css / api.ts).
import { useState } from 'react';
import { Platform } from 'react-native';
import { api, API_URL } from '../lib/api';

/** luxe.css :root — the uploaded admin's final palette. */
export const T = {
  g0: '#082E19', g1: '#0B3B21', g2: '#145A32', g3: '#1F6B3C', gold: '#C9A227', gold2: '#E6C45C', goldl: '#F5E7B4',
  cream: '#FBF6E8', ivory: '#FFFDF7', ink: '#23231A', soft: '#6F6A55', line: 'rgba(176,141,32,0.26)', danger: '#B3453C',
  up: '#1F6B3C', dn: '#C0463B', sandal: 'rgba(201,162,39,0.12)', kpi: 'rgba(201,162,39,0.10)',
};
/** charts.tsx palette */
export const CH = { green: '#1F6B3C', green2: '#2E8B57', gold: '#C9A227', amber: '#E3A33B', blue: '#5B83B0', rose: '#C86F7B', purple: '#8A74B8', grey: '#9A978C', ink: '#2B2A22' };
/** .w-<tone> text / chip background */
export const TONE: Record<string, [string, string]> = {
  blue: ['#4A74A8', 'rgba(91,131,176,0.14)'], amber: ['#B7791F', 'rgba(227,163,59,0.17)'], green: ['#1F6B3C', 'rgba(46,139,87,0.14)'],
  gold: ['#A88415', 'rgba(201,162,39,0.18)'], rose: ['#B8525F', 'rgba(200,111,123,0.15)'], grey: ['#6D7077', 'rgba(120,125,135,0.13)'], purple: ['#7A63AE', 'rgba(138,116,184,0.15)'],
};
/** styles.css .b-<status> */
export const BADGE: Record<string, [string, string]> = {
  submitted: ['#E3EEFF', '#1A4C9C'], request_pending: ['#E3EEFF', '#1A4C9C'], under_review: ['#FFF1CC', '#8A5A00'], draft: ['#FFF1CC', '#8A5A00'],
  quote_sent: ['#EBDDFB', '#5B2A9A'], sent: ['#EBDDFB', '#5B2A9A'], changes_requested: ['#FFE0CC', '#A04000'], quote_approved: ['#D8F0DD', '#145A32'],
  approved: ['#D8F0DD', '#145A32'], confirmed: ['#145A32', '#FFFFFF'], completed: ['#D9E2E8', '#33505F'], cancelled: ['#F8D7D4', '#B3261E'],
  received: ['#D8F0DD', '#145A32'], void: ['#F8D7D4', '#B3261E'], superseded: ['#D9E2E8', '#33505F'], rejected: ['#F8D7D4', '#B3261E'],
};
/** App.tsx META hues per module */
export const META: Record<string, [string, string]> = {
  '/': ['dashboard', '#0A84FF'], '/requests': ['requests', '#FF9F0A'], '/calendar': ['calendar', '#FF453A'], '/tamil-calendar': ['tamil', '#FF375F'], '/bookings': ['bookings', '#5E5CE6'],
  '/payments': ['payments', '#30D158'], '/expenses': ['expenses', '#FFB800'], '/reports': ['reports', '#BF5AF2'], '/menu': ['menu', '#00C7BE'], '/customers': ['customers', '#32ADE6'], '/settings': ['settings', '#8E8E93'], '/staff': ['staff', '#A2845E'],
};
export const NAV: [string, string, string][] = [['/', 'Dashboard', 'dashboard.view'], ['/requests', 'Requests', 'requests.view'], ['/calendar', 'Calendar', 'calendar.view'], ['/tamil-calendar', 'Tamil Calendar', 'calendar.view'],
  ['/bookings', 'Bookings', 'calendar.view'], ['/payments', 'Payments', 'payments.view'], ['/expenses', 'Expenses', 'expenses.manage'], ['/reports', 'Reports', 'reports.view'], ['/menu', 'Menu', 'menu.manage'], ['/customers', 'Customers', 'crm.view'], ['/settings', 'Settings', 'calendar.view'], ['/staff', 'Staff', 'staff.manage']];
export const TAB = ['/', '/requests', '/calendar', '/bookings'];

const SYSTEM_FONT = Platform.select({ ios: 'System', android: undefined, web: 'system-ui' });
const SYSTEM_MED = Platform.select({ ios: 'System', android: 'sans-serif-medium', web: 'system-ui' });
const SYSTEM_BOLD = Platform.select({ ios: 'System', android: 'sans-serif-bold', web: 'system-ui' });
export const FONT = { display: SYSTEM_BOLD, body: SYSTEM_FONT, med: SYSTEM_MED, bold: SYSTEM_BOLD, ta: SYSTEM_FONT, taB: SYSTEM_BOLD };
export const shadow = { shadowColor: '#3C300A', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 };

export const label = (s?: string | null) => (s ?? '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
export const inr = (n: unknown) => { const v = Number(n ?? 0); return '₹' + v.toLocaleString('en-IN', Number.isInteger(v) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
export const fmtDate = (d?: string | null) => d ? new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const imgUrl = (u?: string | null) => (!u ? null : u.startsWith('http') ? u : API_URL + u);
export const methodLabel = (m: string) => m === 'upi' ? 'UPI' : label(m);

export const get = <R = any>(p: string) => api<R>(p);
export const send = <R = any>(method: string, p: string, body?: unknown) => api<R>(p, { method, ...(body === undefined ? {} : { json: body }) });

/** Authenticated PDF / Excel export (web download, native cache + share sheet). Implemented in ../lib/adminFiles. */
export { download, openPdf } from '../lib/adminFiles';

export function useAct() {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<unknown>(null);
  const run = async <R,>(f: () => Promise<R>): Promise<R | undefined> => { setBusy(true); setErr(null); try { return await f(); } catch (e) { setErr(e); } finally { setBusy(false); } };
  return { busy, err, run, setErr };
}
export const STATUSES = ['request_pending', 'quote_sent', 'approved', 'confirmed', 'completed', 'cancelled'];
export const SLOTS = ['morning', 'afternoon', 'evening'];

/** Maps the uploaded admin's web paths to the native (staff) routes. */
export function route(web: string): string {
  const [p, q] = web.split('?'); const qs = q ? `?${q}` : '';
  let m = p.match(/^\/requests\/(\d+)$/); if (m) return `/(staff)/request-detail/${m[1]}`;
  m = p.match(/^\/bookings\/(\d+)\/workspace$/); if (m) return `/(staff)/workspace/${m[1]}`;
  if (p === '/' || p === '') return '/(staff)' + qs;
  return '/(staff)' + p + qs;
}

/** Original admin upload(): picks a photo and POSTs multipart to /admin/menu/upload (JPEG/PNG/WebP, max 3 MB). Returns null if cancelled. */
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export async function pickAndUpload(): Promise<string | null> {
  const IP = await import('expo-image-picker');
  if (Platform.OS !== 'web') { const p = await IP.requestMediaLibraryPermissionsAsync(); if (!p.granted) throw new Error('Photo library permission is needed to attach a photo. Allow it in your phone settings.'); }
  const r = await IP.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsMultipleSelection: false });
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0]; const name = a.fileName ?? a.uri.split('/').pop() ?? 'photo.jpg';
  const ext = name.split('.').pop()?.toLowerCase(); const type = a.mimeType ?? (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
  if (!OK_TYPES.includes(type)) throw new Error('Only JPEG, PNG or WebP photos are allowed.');
  if (a.fileSize != null && a.fileSize > 3 * 1024 * 1024) throw new Error('Image must be 3 MB or smaller');
  const fd = new FormData();
  if (Platform.OS === 'web') { const b = a.file ?? await (await fetch(a.uri)).blob(); if (b.size > 3 * 1024 * 1024) throw new Error('Image must be 3 MB or smaller'); fd.append('file', b as Blob, name); }
  else fd.append('file', { uri: a.uri, name, type } as unknown as Blob);
  const res = await api<{ url: string }>('/admin/menu/upload', { method: 'POST', body: fd });
  return res.url;
}
