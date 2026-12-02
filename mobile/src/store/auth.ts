import { create } from 'zustand';
import { Platform } from 'react-native';
import { api, setTokens, setLogoutHandler, storage } from '../lib/api';

/** Staff use the admin portal (same web address, /admin/). Web only; the phone app is for customers. */
function toAdmin(): boolean {
  if (Platform.OS !== 'web') return false;
  const w = window as any; if (w.__openAdmin) w.__openAdmin(); else window.location.assign('/portal/');
  return true;
}

export type User = { id: number; name: string; phone: string; email: string | null; role: string };
type S = { user: User | null; ready: boolean; boot: () => Promise<void>; login: (p: string, pw: string) => Promise<void>;
  register: (d: { name: string; phone: string; email?: string; password: string }) => Promise<void>; logout: () => Promise<void>; setUser: (u: User) => void };

const persist = async (d: { user: User; accessToken: string; refreshToken: string }) => {
  setTokens({ access: d.accessToken, refresh: d.refreshToken });
  await storage.set('kannan.tokens', JSON.stringify({ access: d.accessToken, refresh: d.refreshToken }));
};
export const useAuth = create<S>((set) => {
  setLogoutHandler(() => { setTokens(null); storage.del('kannan.tokens'); set({ user: null }); });
  return {
    user: null, ready: false,
    boot: async () => {
      try {
        const raw = await storage.get('kannan.tokens');
        if (raw) { setTokens(JSON.parse(raw)); const me = await api<User>('/auth/me'); if (me.role !== 'customer') { if (toAdmin()) { set({ ready: true }); return; } throw new Error('staff'); } set({ user: me }); }
      } catch { setTokens(null); await storage.del('kannan.tokens'); }
      set({ ready: true });
    },
    login: async (phone, password) => { const d = await api('/auth/login', { method: 'POST', json: { phone, password } }); await persist(d);
      if (d.user.role !== 'customer') { if (toAdmin()) return; setTokens(null); await storage.del('kannan.tokens'); throw new Error('Staff accounts sign in to the admin portal on the web.'); }
      set({ user: d.user }); },
    register: async (body) => { const d = await api('/auth/register', { method: 'POST', json: body }); await persist(d); set({ user: d.user }); },
    logout: async () => {
      const raw = await storage.get('kannan.tokens');
      try { if (raw) await api('/auth/logout', { method: 'POST', json: { refreshToken: JSON.parse(raw).refresh } }); } catch {}
      setTokens(null); await storage.del('kannan.tokens'); set({ user: null });
    },
    setUser: (u) => set({ user: u }),
  };
});
