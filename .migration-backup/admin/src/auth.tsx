import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { get, login as apiLogin, setTokens, hasTokens, setLogoutHandler, goHome } from './api';
type Me = { id: number; role: string; name?: string; username?: string | null; phone?: string; permissions: string[] };
type Ctx = { me: Me | null; loading: boolean; signIn: (p: string, pw: string) => Promise<void>; signOut: () => void; can: (p: string) => boolean };
const A = createContext<Ctx>(null as any);
export const useAuth = () => useContext(A);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null); const [loading, setLoading] = useState(hasTokens());
  const signOut = () => { setTokens(null); setMe(null); goHome(); };
  useEffect(() => { setLogoutHandler(signOut); if (hasTokens()) get('/admin/me').then(setMe).catch(() => setTokens(null)).finally(() => setLoading(false)); }, []);
  const signIn = async (phone: string, pw: string) => {
    const r = await apiLogin(phone, pw); setTokens({ access: r.access, refresh: r.refresh });
    try { setMe(await get('/admin/me')); } catch { setTokens(null); throw new Error('This account does not have admin portal access.'); }
  };
  return <A.Provider value={{ me, loading, signIn, signOut, can: (p) => !!me?.permissions.includes(p) }}>{children}</A.Provider>;
}
