'use client';
import { useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

type Tenant = { id: string; name: string };
type Patient = { id: string; fullName: string; mrn: string; sex?: string; phone?: string };
type Encounter = {
  id: string; status: string; tokenNumber?: number | null; chiefComplaint?: string | null;
  scheduledAt?: string | null; patient: { fullName: string; mrn: string };
};
type Provider = { id: string; user: { fullName: string }; department?: { name: string }; schedules?: { dayOfWeek: number; startTime: string; endTime: string }[] };

const statusColor: Record<string, string> = {
  WAITING: 'bg-amber-100 text-amber-700',
  SCHEDULED: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-emerald-100 text-emerald-700',
  COMPLETED: 'bg-gray-100 text-gray-500',
  CANCELLED: 'bg-red-50 text-red-600',
};

function ReceptionInner() {
  const { profile } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantId, setTenantId] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [queue, setQueue] = useState<Encounter[]>([]);
  const [today, setToday] = useState<Encounter[]>([]);
  const [error, setError] = useState<string | null>(null);

  const todayDayOfWeek = new Date().getDay();

  // Quick register form
  const [regForm, setRegForm] = useState({ fullName: '', sex: '', phone: '' });
  const [regBusy, setRegBusy] = useState(false);
  // Walk-in form
  const [visitForm, setVisitForm] = useState({ patientId: '', complaint: '', providerId: '' });
  const [visitBusy, setVisitBusy] = useState(false);
  // Active section
  const [section, setSection] = useState<'queue' | 'register'>('queue');

  useEffect(() => {
    if (!profile) return;
    if (profile.isPlatform) {
      apiGet<Tenant[]>('/platform/tenants').then(t => { setTenants(t); if (t[0]) setTenantId(t[0].id); }).catch(e => setError(String(e)));
    } else {
      const t = profile.tenants.map(m => ({ id: m.tenantId, name: m.tenantName }));
      setTenants(t); if (t[0]) setTenantId(t[0].id);
    }
  }, [profile]);

  const refresh = useCallback(async () => {
    if (!tenantId) return;
    try {
      const [q, t, p, prov] = await Promise.all([
        apiGet<Encounter[]>('/encounters/queue', tenantId),
        apiGet<Encounter[]>('/encounters', tenantId),
        apiGet<Patient[]>('/patients', tenantId),
        apiGet<Provider[]>('/schedules/providers', tenantId).catch(() => []),
      ]);
      setQueue(q); setToday(t); setPatients(p); setProviders(prov); setError(null);
    } catch (e) { setError(String(e)); }
  }, [tenantId]);

  useEffect(() => { refresh(); const i = setInterval(refresh, 5000); return () => clearInterval(i); }, [refresh]);

  async function quickRegister() {
    if (!regForm.fullName.trim()) return;
    setRegBusy(true); setError(null);
    try {
      await apiPost('/patients', { fullName: regForm.fullName, sex: regForm.sex || undefined, phone: regForm.phone || undefined }, tenantId);
      setRegForm({ fullName: '', sex: '', phone: '' }); await refresh();
    } catch (e) { setError(String(e)); } finally { setRegBusy(false); }
  }

  async function addWalkIn() {
    if (!visitForm.patientId) return;
    setVisitBusy(true); setError(null);
    try {
      await apiPost('/encounters', {
        patientId: visitForm.patientId,
        chiefComplaint: visitForm.complaint || undefined,
        providerId: visitForm.providerId || undefined,
      }, tenantId);
      setVisitForm({ patientId: '', complaint: '', providerId: '' }); await refresh();
    } catch (e) { setError(String(e)); } finally { setVisitBusy(false); }
  }

  async function act(id: string, action: 'checkin' | 'cancel') {
    try { await apiPost(`/encounters/${id}/${action}`, {}, tenantId); await refresh(); }
    catch (e) { setError(String(e)); }
  }

  const field = 'rounded-lg border border-line px-3 py-2 text-sm w-full';
  const waiting = queue.length;
  const inProgress = today.filter(e => e.status === 'IN_PROGRESS').length;
  const done = today.filter(e => e.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">Reception</h1>
          <p className="text-sm text-ink/60 mt-1">Front desk — register patients and manage the OPD queue.</p>
        </div>
        <label className="text-sm text-ink/60">Hospital{' '}
          <select className="rounded-lg border border-line px-3 py-2 text-sm ml-1" value={tenantId} onChange={e => setTenantId(e.target.value)}>
            {tenants.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        <div className="rounded-xl border border-line bg-white p-3 text-center">
          <div className="text-xl font-display text-primary">{patients.length}</div>
          <div className="text-xs text-ink/50">Patients</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-3 text-center">
          <div className="text-xl font-display text-amber-600">{waiting}</div>
          <div className="text-xs text-ink/50">Waiting</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-3 text-center">
          <div className="text-xl font-display text-emerald-600">{inProgress}</div>
          <div className="text-xs text-ink/50">In Consult</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-3 text-center">
          <div className="text-xl font-display text-ink/70">{done}</div>
          <div className="text-xs text-ink/50">Done</div>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex gap-1">
        <button onClick={() => setSection('queue')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${section === 'queue' ? 'bg-primary text-white' : 'bg-white border border-line text-ink/70'}`}>
          Queue & Walk-in
        </button>
        <button onClick={() => setSection('register')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${section === 'register' ? 'bg-primary text-white' : 'bg-white border border-line text-ink/70'}`}>
          Quick Register
        </button>
      </div>

      {section === 'queue' && (
        <>
          {/* Add walk-in */}
          <div className="rounded-2xl border border-line bg-white p-5">
            <h2 className="font-medium text-ink mb-3">Add Walk-in</h2>
            <div className="grid sm:grid-cols-4 gap-3">
              <select className={field} value={visitForm.patientId} onChange={e => setVisitForm({...visitForm, patientId: e.target.value})}>
                <option value="">Select patient…</option>
                {patients.map(p => <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>)}
              </select>
              <select className={field} value={visitForm.providerId} onChange={e => setVisitForm({...visitForm, providerId: e.target.value})}>
                <option value="">Any doctor</option>
                {providers.map(p => {
                  const todaySched = p.schedules?.find(s => s.dayOfWeek === todayDayOfWeek);
                  const schedText = todaySched ? `(Today: ${todaySched.startTime}-${todaySched.endTime})` : `(Not scheduled today)`;
                  return <option key={p.id} value={p.id}>{p.user.fullName} {schedText}</option>;
                })}
              </select>
              <input className={field} placeholder="Chief complaint" value={visitForm.complaint} onChange={e => setVisitForm({...visitForm, complaint: e.target.value})} />
              <button onClick={addWalkIn} disabled={visitBusy || !visitForm.patientId}
                className="rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 disabled:opacity-50">
                {visitBusy ? 'Adding…' : '+ Walk-in Token'}
              </button>
            </div>
          </div>

          {/* Live queue */}
          <div>
            <h2 className="font-medium text-ink mb-3">Live Queue <span className="text-xs text-ink/40">(5s refresh)</span></h2>
            {queue.length === 0 ? <div className="rounded-xl border border-line bg-white p-6 text-sm text-ink/50 text-center">Queue is empty.</div> : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {queue.map(e => (
                  <div key={e.id} className="rounded-xl border border-line bg-white p-4 flex items-center gap-3">
                    <div className="h-11 w-11 rounded-lg bg-primary/10 grid place-items-center font-display text-lg text-primary-dark">{e.tokenNumber}</div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-ink text-sm truncate">{e.patient.fullName}</div>
                      <div className="text-xs text-ink/50 truncate">{e.chiefComplaint || e.patient.mrn}</div>
                    </div>
                    <button onClick={() => act(e.id, 'cancel')} className="text-xs text-ink/40 hover:text-red-600">✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Today's visits */}
          <div className="rounded-2xl border border-line bg-white overflow-hidden">
            <div className="px-5 py-3 text-xs uppercase tracking-wide text-ink/50 bg-paper">Today's Visits ({today.length})</div>
            {today.length === 0 ? <div className="p-6 text-sm text-ink/50 text-center">No visits today.</div> : (
              <table className="w-full text-sm">
                <tbody>
                  {today.map(e => (
                    <tr key={e.id} className="border-t border-line">
                      <td className="px-5 py-2.5 font-mono text-xs text-ink/60 w-14">{e.tokenNumber ? `#${e.tokenNumber}` : '—'}</td>
                      <td className="px-5 py-2.5 font-medium text-ink">{e.patient.fullName}</td>
                      <td className="px-5 py-2.5 text-ink/60 text-xs">{e.chiefComplaint || '—'}</td>
                      <td className="px-5 py-2.5"><span className={`text-xs px-2 py-0.5 rounded-full ${statusColor[e.status] ?? 'bg-gray-100'}`}>{e.status}</span></td>
                      <td className="px-5 py-2.5 text-right">
                        {e.status === 'SCHEDULED' && <button onClick={() => act(e.id, 'checkin')} className="text-xs text-primary-dark hover:underline">Check in</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {section === 'register' && (
        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-medium text-ink mb-4">Quick Patient Registration</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <input className={field} placeholder="Full name *" value={regForm.fullName} onChange={e => setRegForm({...regForm, fullName: e.target.value})} />
            <select className={field} value={regForm.sex} onChange={e => setRegForm({...regForm, sex: e.target.value})}>
              <option value="">Sex…</option><option value="F">Female</option><option value="M">Male</option><option value="OTHER">Other</option>
            </select>
            <input className={field} placeholder="Phone (+91…)" value={regForm.phone} onChange={e => setRegForm({...regForm, phone: e.target.value})} />
          </div>
          <button onClick={quickRegister} disabled={regBusy || !regForm.fullName.trim()}
            className="mt-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 disabled:opacity-50">
            {regBusy ? 'Registering…' : 'Register & Ready'}
          </button>
          {/* Recent patients */}
          {patients.length > 0 && (
            <div className="mt-6">
              <h3 className="text-xs uppercase tracking-wide text-ink/50 mb-2">Recent Patients</h3>
              <div className="space-y-1">
                {patients.slice(0, 10).map(p => (
                  <div key={p.id} className="flex items-center justify-between text-sm py-1.5 border-b border-line last:border-0">
                    <span><span className="font-medium text-ink">{p.fullName}</span> <span className="text-ink/40 text-xs">{p.mrn}</span></span>
                    <span className="text-ink/50 text-xs">{p.phone || '—'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ReceptionPage() {
  return <Protected><ReceptionInner /></Protected>;
}
