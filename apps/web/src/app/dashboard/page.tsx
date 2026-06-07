'use client';
import { useAuth } from '@/lib/auth-context';
export default function Dashboard() {
  const { profile } = useAuth();
  const m = profile?.tenants[0];
  return (
    <div className="space-y-3">
      <h1 className="font-display text-3xl text-ink">Welcome{profile ? `, ${profile.fullName}` : ''}</h1>
      <p className="text-sm text-ink/60">
        {m ? <>You're signed in to <b>{m.tenantName}</b> as <b>{m.roles.join(', ') || 'staff'}</b>.</> : 'No tenant membership.'}
      </p>
      <div className="rounded-xl border border-line bg-white p-5 text-sm text-ink/60">
        Your role dashboard (Reception / Doctor / Admin) is built in Phase 2.
      </div>
    </div>
  );
}
