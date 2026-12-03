import { create } from 'zustand';
import { api, setTokens, setLogoutHandler, storage } from '../lib/api';

export type User = { id: number; name: string; phone: string; email: string | null; role: string; permissions?: string[] };
type S = { user: User | null; ready: boolean; boot: () => Promise<void>; login: (p: string, pw: string) => Promise<void>;
  register: (d: { name: string; phone: string; email?: string; password: string }) => Promise<void>;
  setupStaff: (d: { name: string; phone: string; username: string; password: string }) => Promise<void>;
  logout: () => Promise<void>; setUser: (u: User) => void };

const persist = async (d: { user: User; accessToken: string; refreshToken: string }) => {
  setTokens({ access: d.accessToken, refresh: d.refreshToken });
  await storage.set('kannan.tokens', JSON.stringify({ access: d.accessToken, refresh: d.refreshToken }));
};
const profile = async (user: User): Promise<User> => user.role === 'customer' ? user : { ...user, ...await api<User>('/admin/me') };
export const useAuth = create<S>((set) => {
  setLogoutHandler(() => { setTokens(null); storage.del('kannan.tokens'); set({ user: null }); });
  return {
    user: null, ready: false,
    boot: async () => {
      try {
        const raw = await storage.get('kannan.tokens');
        if (raw) {
          setTokens(JSON.parse(raw));
          const me = await api<User>('/auth/me');
          set({ user: await profile(me) });
        }
      } catch { setTokens(null); await storage.del('kannan.tokens'); }
      set({ ready: true });
    },
    login: async (phone, password) => {
      const d = await api<{ user: User; accessToken: string; refreshToken: string }>('/auth/login', { method: 'POST', json: { phone, password } });
      await persist(d);
      try { set({ user: await profile(d.user) }); }
      catch (error) { setTokens(null); await storage.del('kannan.tokens'); throw error; }
    },
    register: async (body) => { const d = await api('/auth/register', { method: 'POST', json: body }); await persist(d); set({ user: d.user }); },
    setupStaff: async (body) => {
      const d = await api<{ user: User; accessToken: string; refreshToken: string }>('/auth/setup', { method: 'POST', json: body });
      await persist(d);
      try { set({ user: await profile(d.user) }); }
      catch (error) { setTokens(null); await storage.del('kannan.tokens'); throw error; }
    },
    logout: async () => {
      const raw = await storage.get('kannan.tokens');
      try { if (raw) await api('/auth/logout', { method: 'POST', json: { refreshToken: JSON.parse(raw).refresh } }); } catch {}
      setTokens(null); await storage.del('kannan.tokens'); set({ user: null });
    },
    setUser: (u) => set({ user: u }),
  };
});
