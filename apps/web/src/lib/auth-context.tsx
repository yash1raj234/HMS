'use client';
// HMS SaaS — auth context. Holds the signed-in session + our profile (roles/permissions/tenants).
// In dev mode (NEXT_PUBLIC_AUTH_MODE=dev) it skips Firebase and treats you as Super Admin.
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

const DEV = process.env.NEXT_PUBLIC_AUTH_MODE === 'dev';
const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export interface Membership { tenantId: string; tenantName: string; status: string; roles: string[]; permissions: string[] }
export interface Profile { id: string; email: string; fullName: string; isPlatform: boolean; tenants: Membership[] }

interface AuthCtx {
  loading: boolean;
  profile: Profile | null;
  activeTenantId: string | null;
  setActiveTenant: (id: string) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used within <AuthProvider>');
  return c;
};

/** Build auth headers for API calls — exported so the api client reuses the exact same logic. */
export async function authHeaders(activeTenantId?: string | null): Promise<HeadersInit> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (DEV) { h['X-Dev-Platform'] = '1'; }
  else {
    const { auth } = await import('./firebase');
    const token = await auth.currentUser?.getIdToken();
    if (token) h['Authorization'] = `Bearer ${token}`;
  }
  if (activeTenantId) h['X-Tenant-Id'] = activeTenantId;
  return h;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<string | null>(null);

  async function loadProfile() {
    try {
      const res = await fetch(`${API}/auth/me`, { headers: await authHeaders(activeTenantId), cache: 'no-store' });
      if (!res.ok) { setProfile(null); return; }
      const p: Profile = await res.json();
      setProfile(p);
      if (!activeTenantId && p.tenants[0]) setActiveTenantId(p.tenants[0].tenantId);
    } catch (err) {
      console.error('Failed to connect to API:', err);
      setProfile(null);
    } finally { 
      setLoading(false); 
    }
  }

  useEffect(() => {
    if (DEV) { loadProfile(); return; }
    let unsub = () => {};
    import('./firebase').then(({ auth }) => {
      const { onAuthStateChanged } = require('firebase/auth');
      unsub = onAuthStateChanged(auth, (u: unknown) => { u ? loadProfile() : (setProfile(null), setLoading(false)); });
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(email: string, password: string) {
    const { auth } = await import('./firebase');
    const { signInWithEmailAndPassword } = await import('firebase/auth');
    await signInWithEmailAndPassword(auth, email, password);
    await loadProfile();
  }
  async function logout() {
    if (!DEV) { const { auth } = await import('./firebase'); const { signOut } = await import('firebase/auth'); await signOut(auth); }
    setProfile(null);
  }

  return (
    <Ctx.Provider value={{ loading, profile, activeTenantId, setActiveTenant: setActiveTenantId, login, logout }}>
      {children}
    </Ctx.Provider>
  );
}

/** Where a user lands after login, based on their role. */
export function landingPath(p: Profile): string {
  if (p.isPlatform) return '/platform';
  const roles = p.tenants[0]?.roles ?? [];
  if (roles.includes('DOCTOR')) return '/doctor';
  if (roles.includes('RECEPTION')) return '/opd';
  if (roles.includes('HOSPITAL_ADMIN')) return '/admin';
  return '/dashboard';
}
