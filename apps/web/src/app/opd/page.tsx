'use client';
import { useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

type Tenant = { id: string; name: string };
type Patient = { id: string; fullName: string; mrn: string };
type Encounter = {
  id: string; status: string; tokenNumber?: number | null; chiefComplaint?: string | null;
  scheduledAt?: string | null; patient: { fullName: string; mrn: string };
};

const statusColor: Record<string, string> = {
  WAITING: 'bg-amber-100 text-amber-700',
  SCHEDULED: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-primary/10 text-primary-dark',
  COMPLETED: 'bg-gray-100 text-gray-600',
  CANCELLED: 'bg-red-50 text-red-600',
};

function OpdInner() {
  const { profile } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantId, setTenantId] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [queue, setQueue] = useState<Encounter[]>([]);
  const [today, setToday] = useState<Encounter[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [patientId, setPatientId] = useState('');
  const [complaint, setComplaint] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    if (profile.isPlatform) {
      apiGet<Tenant[]>('/platform/tenants').then((t) => { setTenants(t); if (t[0]) setTenantId(t[0].id); }).catch((e) => setError(String(e)));
    } else {
      const t = profile.tenants.map((m) => ({ id: m.tenantId, name: m.tenantName }));
      setTenants(t); if (t[0]) setTenantId(t[0].id);
    }
  }, [profile]);

  const refresh = useCallback(async () => {
    if (!tenantId) return;
    try {
      const [q, t, p] = await Promise.all([
        apiGet<Encounter[]>('/encounters/queue', tenantId),
        apiGet<Encounter[]>('/encounters', tenantId),
        apiGet<Patient[]>('/patients', tenantId),
      ]);
      setQueue(q); setToday(t); setPatients(p); setError(null);
    } catch (e) { setError(String(e)); }
  }, [tenantId]);

  // Live-ish queue: poll every 5s. (Socket.io realtime is a later enhancement.)
  useEffect(() => { refresh(); const i = setInterval(refresh, 5000); return () => clearInterval(i); }, [refresh]);

  async function addVisit(walkIn: boolean) {
    if (!patientId) return;
    setBusy(true); setError(null);
    try {
      await apiPost('/encounters', {
        patientId, chiefComplaint: complaint || undefined,
        scheduledAt: walkIn ? undefined : (scheduledAt || new Date().toISOString()),
      }, tenantId);
      setPatientId(''); setComplaint(''); setScheduledAt(''); await refresh();
    } catch (e) { setError(String(e)); } finally { setBusy(false); }
  }
  async function act(id: string, action: 'checkin' | 'cancel') {
    try { await apiPost(`/encounters/${id}/${action}`, {}, tenantId); await refresh(); }
    catch (e) { setError(String(e)); }
  }

  const field = 'rounded-lg border border-line px-3 py-2 text-sm';

  return (
    <div className="space-y-7">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">OPD</h1>
          <p className="text-sm text-ink/60 mt-1">Register walk-ins, book appointments, manage the queue.</p>
        </div>
        <label className="text-sm text-ink/60">Hospital{' '}
          <select className={`${field} ml-1`} value={tenantId} onChange={(e) => setTenantId(e.target.value)}>
            {tenants.length === 0 && <option value="">No hospital</option>}
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      </div>

      {/* New visit */}
      <div className="rounded-2xl border border-line bg-white p-5">
        <h2 className="font-medium text-ink mb-4">New OPD visit</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <select className={field} value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Select patient…</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>)}
          </select>
          <input className={field} placeholder="Chief complaint" value={complaint} onChange={(e) => setComplaint(e.target.value)} />
          <input className={field} type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
        </div>
        <div className="mt-4 flex gap-3">
          <button onClick={() => addVisit(true)} disabled={busy || !patientId}
            className="rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 disabled:opacity-50">
            Add walk-in (token)
          </button>
          <button onClick={() => addVisit(false)} disabled={busy || !patientId}
            className="rounded-lg border border-line text-ink text-sm font-medium px-4 py-2 disabled:opacity-50">
            Book appointment
          </button>
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* Queue board */}
      <div>
        <h2 className="font-medium text-ink mb-3">Live queue <span className="text-xs text-ink/40">(updates every 5s)</span></h2>
        {queue.length === 0 ? <div className="rounded-xl border border-line bg-white p-6 text-sm text-ink/50 text-center">Queue is empty.</div>
          : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {queue.map((e) => (
              <div key={e.id} className="rounded-xl border border-line bg-white p-4 flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 grid place-items-center font-display text-xl text-primary-dark">{e.tokenNumber}</div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-ink truncate">{e.patient.fullName}</div>
                  <div className="text-xs text-ink/50 truncate">{e.chiefComplaint || e.patient.mrn}</div>
                </div>
                <button onClick={() => act(e.id, 'cancel')} className="text-xs text-ink/40 hover:text-red-600">Cancel</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Today */}
      <div className="rounded-2xl border border-line bg-white overflow-hidden">
        <div className="px-5 py-3 text-xs uppercase tracking-wide text-ink/50 bg-paper">Today's visits</div>
        {today.length === 0 ? <div className="p-6 text-center text-sm text-ink/50">No visits today.</div>
          : (
          <table className="w-full text-sm">
            <tbody>
              {today.map((e) => (
                <tr key={e.id} className="border-t border-line">
                  <td className="px-5 py-3 font-mono text-xs text-ink/60 w-16">{e.tokenNumber ? `#${e.tokenNumber}` : '—'}</td>
                  <td className="px-5 py-3 font-medium text-ink">{e.patient.fullName}</td>
                  <td className="px-5 py-3 text-ink/60">{e.chiefComplaint || '—'}</td>
                  <td className="px-5 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${statusColor[e.status] ?? 'bg-gray-100'}`}>{e.status}</span></td>
                  <td className="px-5 py-3 text-right">
                    {e.status === 'SCHEDULED' && <button onClick={() => act(e.id, 'checkin')} className="text-xs text-primary-dark hover:underline">Check in</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function OpdPage() {
  return <Protected><OpdInner /></Protected>;
}
