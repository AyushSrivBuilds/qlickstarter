"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";

export type Me = {
  user: any; email_verified: boolean; membership: { status: string; roles: string[] }; is_admin: boolean; mfa: boolean; admin_2fa_required?: boolean;
};
type S = { me: Me | null; loading: boolean; refresh: () => Promise<void>; signIn: (t: string) => Promise<void>; signOut: () => void };
const Ctx = createContext<S>({ me: null, loading: true, refresh: async () => {}, signIn: async () => {}, signOut: () => {} });

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    if (!getToken()) { setMe(null); setLoading(false); return; }
    try { setMe(await api<Me>("/me")); } catch { setMe(null); } finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const signIn = async (t: string) => { setToken(t); await refresh(); };
  const signOut = () => { setToken(null); setMe(null); };
  return <Ctx.Provider value={{ me, loading, refresh, signIn, signOut }}>{children}</Ctx.Provider>;
}
export const useSession = () => useContext(Ctx);
export const isMember = (me: Me | null) => !!me && me.email_verified && me.membership.status === "approved";
