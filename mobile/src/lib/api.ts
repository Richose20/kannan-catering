import Constants from 'expo-constants';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const base = process.env.EXPO_PUBLIC_API_URL ?? (Constants.expoConfig?.extra?.apiUrl as string) ?? 'http://10.0.2.2:4000';
export const API_URL = Platform.OS === 'web' ? (process.env.EXPO_PUBLIC_API_URL ?? window.location.origin) : base;

// SecureStore on device, localStorage on web.
export const storage = {
  get: async (k: string) => (Platform.OS === 'web' ? localStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: async (k: string, v: string) => (Platform.OS === 'web' ? localStorage.setItem(k, v) : SecureStore.setItemAsync(k, v)),
  del: async (k: string) => (Platform.OS === 'web' ? localStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
};
export class ApiError extends Error { constructor(public status: number, message: string, public details?: Record<string, string[]>) { super(message); } }

let tokens: { access: string; refresh: string } | null = null;
let onLogout: () => void = () => {};
export const setTokens = (t: typeof tokens) => { tokens = t; };
export const setLogoutHandler = (fn: () => void) => { onLogout = fn; };

async function raw(path: string, init: RequestInit = {}, auth = true) {
  const apiPath = Platform.OS === 'web' ? `/api${path}` : path;
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) };
  if (auth && tokens) headers.Authorization = `Bearer ${tokens.access}`;
  return fetch(API_URL + apiPath, { ...init, headers });
}
let refreshing: Promise<boolean> | null = null;
async function refresh() {
  if (!tokens) return false;
  refreshing ??= (async () => {
    const r = await raw('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: tokens!.refresh }) }, false);
    if (!r.ok) return false;
    const d = await r.json(); tokens = { access: d.accessToken, refresh: d.refreshToken };
    await storage.set('kannan.tokens', JSON.stringify(tokens)); return true;
  })().finally(() => { refreshing = null; });
  return refreshing;
}
export async function api<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const opts = { ...init, body: init.json !== undefined ? JSON.stringify(init.json) : init.body };
  let r: Response;
  try { r = await raw(path, opts); } catch { throw new ApiError(0, 'Cannot reach the server. Check your internet connection.'); }
  if (r.status === 401 && tokens && !path.startsWith('/auth/')) {
    if (await refresh()) r = await raw(path, opts); else { onLogout(); }
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, data.error ?? 'Something went wrong', data.details);
  return data as T;
}
