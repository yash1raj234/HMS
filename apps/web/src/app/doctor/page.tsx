'use client';
import { useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';
import Link from 'next/link';

type Patient = { fullName: string; mrn: string };
type Encounter = {
  id: string; status: string; tokenNumber?: number | null;
  chiefComplaint?: string | null; startedAt: string;
  patient: Patient;
};
type Provider = {
  id: string; type: string; regNumber?: string;
  user: { fullName: string; email: string };
  department?: { name: string };
};

const statusColor: Record<string, string> = {
  WAITING: 'bg-amber-100 text-amber-700',
  IN_PROGRESS: 'bg-emerald-100 text-emerald-700',
  COMPLETED: 'bg-gray-100 text-gray-500',
  SCHEDULED: 'bg-blue-100 text-blue-700',
};

function DoctorInner() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';
  const [queue, setQueue] = useState<Encounter[]>([]);
  const [completed, setCompleted] = useState<Encounter[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [providerId, setProviderId] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Load providers to find "my" provider ID
  useEffect(() => {
    if (!tenantId) return;
    apiGet<Provider[]>('/schedules/providers', tenantId)
      .then((p) => { setProviders(p); if (p[0]) setProviderId(p[0].id); })
      .catch((e) => setError(String(e)));
  }, [tenantId]);

  const refresh = useCallback(async () => {
    if (!tenantId) return;
    try {
      const [q, c] = await Promise.all([
        apiGet<Encounter[]>(`/encounters/doctor-queue?providerId=${providerId}`, tenantId),
        apiGet<Encounter[]>(`/encounters/doctor-completed?providerId=${providerId}`, tenantId),
      ]);
      setQueue(q); setCompleted(c); setError(null);
    } catch (e) { setError(String(e)); }
  }, [tenantId, providerId]);

  useEffect(() => { if (providerId) { refresh(); const i = setInterval(refresh, 5000); return () => clearInterval(i); } }, [refresh, providerId]);

  async function startConsult(id: string) {
    try { await apiPost(`/encounters/${id}/start`, {}, tenantId); } catch (e) { setError(String(e)); }
  }

  const inProgress = queue.filter(e => e.status === 'IN_PROGRESS');
  const waiting = queue.filter(e => e.status === 'WAITING');

  return (
    <div className="space-y-7">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">Doctor Dashboard</h1>
          <p className="text-sm text-ink/60 mt-1">Your patients for today.</p>
        </div>
        {providers.length > 1 && (
          <select className="rounded-lg border border-line px-3 py-2 text-sm"
            value={providerId} onChange={(e) => setProviderId(e.target.value)}>
            {providers.map(p => <option key={p.id} value={p.id}>{p.user.fullName}</option>)}
          </select>
        )}
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-line bg-white p-4 text-center">
          <div className="text-2xl font-display text-primary">{waiting.length}</div>
          <div className="text-xs text-ink/50 mt-1">Waiting</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-4 text-center">
          <div className="text-2xl font-display text-emerald-600">{inProgress.length}</div>
          <div className="text-xs text-ink/50 mt-1">In Progress</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-4 text-center">
          <div className="text-2xl font-display text-ink/70">{completed.length}</div>
          <div className="text-xs text-ink/50 mt-1">Completed Today</div>
        </div>
      </div>

      {/* Active consultation */}
      {inProgress.length > 0 && (
        <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-5">
          <h2 className="font-medium text-emerald-800 mb-3 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Active Consultation
          </h2>
          {inProgress.map(e => (
            <Link key={e.id} href={`/doctor/consult/${e.id}`}
              className="flex items-center gap-4 rounded-xl bg-white border border-emerald-200 p-4 hover:shadow-md transition-shadow">
              <div className="h-12 w-12 rounded-lg bg-emerald-100 grid place-items-center font-display text-xl text-emerald-700">
                {e.tokenNumber ?? '—'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-ink">{e.patient.fullName}</div>
                <div className="text-xs text-ink/50">{e.chiefComplaint || e.patient.mrn}</div>
              </div>
              <span className="text-sm font-medium text-emerald-700 hover:underline">Continue →</span>
            </Link>
          ))}
        </div>
      )}

      {/* Queue */}
      <div>
        <h2 className="font-medium text-ink mb-3">Waiting Queue <span className="text-xs text-ink/40">(auto-refreshes)</span></h2>
        {waiting.length === 0 ? (
          <div className="rounded-xl border border-line bg-white p-6 text-sm text-ink/50 text-center">No patients waiting.</div>
        ) : (
          <div className="space-y-2">
            {waiting.map(e => (
              <div key={e.id} className="rounded-xl border border-line bg-white p-4 flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 grid place-items-center font-display text-xl text-primary-dark">
                  {e.tokenNumber ?? '—'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-ink">{e.patient.fullName}</div>
                  <div className="text-xs text-ink/50">{e.chiefComplaint || e.patient.mrn}</div>
                </div>
                <button onClick={() => startConsult(e.id)}
                  className="rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 transition-colors">
                  Start Consult
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completed today */}
      {completed.length > 0 && (
        <div className="rounded-2xl border border-line bg-white overflow-hidden">
          <div className="px-5 py-3 text-xs uppercase tracking-wide text-ink/50 bg-paper">Completed Today</div>
          <table className="w-full text-sm">
            <tbody>
              {completed.map(e => (
                <tr key={e.id} className="border-t border-line">
                  <td className="px-5 py-3 font-mono text-xs text-ink/60 w-16">#{e.tokenNumber ?? '—'}</td>
                  <td className="px-5 py-3 font-medium text-ink">{e.patient.fullName}</td>
                  <td className="px-5 py-3 text-ink/60">{e.chiefComplaint || '—'}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusColor[e.status]}`}>{e.status}</span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link href={`/doctor/consult/${e.id}`} className="text-xs text-primary-dark hover:underline">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function DoctorPage() {
  return <Protected><DoctorInner /></Protected>;
}
