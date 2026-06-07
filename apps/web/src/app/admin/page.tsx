'use client';
import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

type Patient = { id: string };
type Encounter = { id: string; status: string; tokenNumber?: number; patient: { fullName: string; mrn: string } };
type Provider = { id: string; type: string; user: { fullName: string; email: string }; department?: { name: string }; schedules: any[] };

function AdminInner() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';
  const tenantName = profile?.tenants[0]?.tenantName ?? 'Hospital';

  const [patients, setPatients] = useState<Patient[]>([]);
  const [today, setToday] = useState<Encounter[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tenantId) return;
    Promise.all([
      apiGet<Patient[]>('/patients', tenantId),
      apiGet<Encounter[]>('/encounters', tenantId),
      apiGet<Provider[]>('/schedules/providers', tenantId).catch(() => []),
    ]).then(([p, e, prov]) => {
      setPatients(p); setToday(e); setProviders(prov); setLoading(false);
    }).catch(e => { setError(String(e)); setLoading(false); });
  }, [tenantId]);

  const waiting = today.filter(e => e.status === 'WAITING').length;
  const inProgress = today.filter(e => e.status === 'IN_PROGRESS').length;
  const completed = today.filter(e => e.status === 'COMPLETED').length;
  const cancelled = today.filter(e => e.status === 'CANCELLED').length;

  if (loading) return <div className="text-sm text-ink/50">Loading dashboard…</div>;

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-3xl text-ink">{tenantName}</h1>
        <p className="text-sm text-ink/60 mt-1">Hospital admin overview for today.</p>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-line bg-white p-5">
          <div className="text-3xl font-display text-primary">{patients.length}</div>
          <div className="text-xs text-ink/50 mt-1">Total Patients</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-5">
          <div className="text-3xl font-display text-ink">{today.length}</div>
          <div className="text-xs text-ink/50 mt-1">Today's Visits</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-5">
          <div className="text-3xl font-display text-emerald-600">{providers.length}</div>
          <div className="text-xs text-ink/50 mt-1">Doctors</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-5">
          <div className="text-3xl font-display text-amber-600">{waiting}</div>
          <div className="text-xs text-ink/50 mt-1">In Queue Now</div>
        </div>
      </div>

      {/* OPD breakdown */}
      <div className="rounded-2xl border border-line bg-white p-5">
        <h2 className="font-medium text-ink mb-4">Today's OPD Breakdown</h2>
        <div className="grid grid-cols-4 gap-4">
          <div className="text-center">
            <div className="inline-block w-16 h-16 rounded-full bg-amber-100 grid place-items-center mb-2">
              <span className="text-xl font-display text-amber-700">{waiting}</span>
            </div>
            <div className="text-xs text-ink/50">Waiting</div>
          </div>
          <div className="text-center">
            <div className="inline-block w-16 h-16 rounded-full bg-emerald-100 grid place-items-center mb-2">
              <span className="text-xl font-display text-emerald-700">{inProgress}</span>
            </div>
            <div className="text-xs text-ink/50">In Progress</div>
          </div>
          <div className="text-center">
            <div className="inline-block w-16 h-16 rounded-full bg-gray-100 grid place-items-center mb-2">
              <span className="text-xl font-display text-gray-600">{completed}</span>
            </div>
            <div className="text-xs text-ink/50">Completed</div>
          </div>
          <div className="text-center">
            <div className="inline-block w-16 h-16 rounded-full bg-red-50 grid place-items-center mb-2">
              <span className="text-xl font-display text-red-500">{cancelled}</span>
            </div>
            <div className="text-xs text-ink/50">Cancelled</div>
          </div>
        </div>
      </div>

      {/* Doctors */}
      {providers.length > 0 && (
        <div className="rounded-2xl border border-line bg-white overflow-hidden">
          <div className="px-5 py-3 bg-paper flex justify-between items-center">
            <span className="text-xs uppercase tracking-wide text-ink/50">Doctors & Staff</span>
            <a href="/admin/schedules" className="text-xs font-medium text-primary hover:underline">Manage Schedules</a>
          </div>
          <table className="w-full text-sm">
            <thead className="text-xs text-ink/50 bg-paper"><tr>
              <th className="text-left px-5 py-2 font-medium">Name</th>
              <th className="text-left px-5 py-2 font-medium">Department</th>
              <th className="text-left px-5 py-2 font-medium">Schedule Days</th>
            </tr></thead>
            <tbody>
              {providers.map(p => (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-5 py-3">
                    <div className="font-medium text-ink">{p.user.fullName}</div>
                    <div className="text-xs text-ink/40">{p.user.email}</div>
                  </td>
                  <td className="px-5 py-3 text-ink/70">{p.department?.name ?? '—'}</td>
                  <td className="px-5 py-3 text-ink/70">
                    {p.schedules.length > 0
                      ? p.schedules.map(s => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][s.dayOfWeek]).join(', ')
                      : <span className="text-ink/30">No schedule</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Recent visits */}
      {today.length > 0 && (
        <div className="rounded-2xl border border-line bg-white overflow-hidden">
          <div className="px-5 py-3 text-xs uppercase tracking-wide text-ink/50 bg-paper">Recent Visits</div>
          <table className="w-full text-sm">
            <tbody>
              {today.slice(0, 10).map(e => (
                <tr key={e.id} className="border-t border-line">
                  <td className="px-5 py-2.5 font-mono text-xs text-ink/60 w-14">#{e.tokenNumber ?? '—'}</td>
                  <td className="px-5 py-2.5 font-medium text-ink">{e.patient.fullName}</td>
                  <td className="px-5 py-2.5"><span className={`text-xs px-2 py-0.5 rounded-full ${
                    e.status === 'WAITING' ? 'bg-amber-100 text-amber-700' :
                    e.status === 'IN_PROGRESS' ? 'bg-emerald-100 text-emerald-700' :
                    e.status === 'COMPLETED' ? 'bg-gray-100 text-gray-600' :
                    'bg-red-50 text-red-600'
                  }`}>{e.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return <Protected><AdminInner /></Protected>;
}
