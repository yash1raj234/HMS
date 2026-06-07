'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, landingPath } from '@/lib/auth-context';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true); setErr(null);
    try {
      await login(email, password);
      // brief refetch settle, then route by role
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/me`, { headers: { 'Content-Type': 'application/json' } }).catch(() => null);
      router.push(res && res.ok ? landingPath(await res.json()) : '/');
    } catch (e) { setErr('Login failed. Check your credentials.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="min-h-[70vh] grid place-items-center">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-7">
        <h1 className="font-display text-2xl text-ink">Sign in</h1>
        <p className="text-sm text-ink/55 mt-1 mb-6">Hospital Management Platform</p>
        <label className="block text-xs text-ink/60 mb-1">Email</label>
        <input className="w-full rounded-lg border border-line px-3 py-2 text-sm mb-4" type="email"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="block text-xs text-ink/60 mb-1">Password</label>
        <input className="w-full rounded-lg border border-line px-3 py-2 text-sm mb-5" type="password"
          value={password} onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()} />
        {err && <div className="text-sm text-red-600 mb-4">{err}</div>}
        <button onClick={submit} disabled={busy}
          className="w-full rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium py-2.5 disabled:opacity-50">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </div>
    </div>
  );
}
