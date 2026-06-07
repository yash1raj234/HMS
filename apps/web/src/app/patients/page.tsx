'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

type Tenant = { id: string; name: string };
type Identifier = { system: string; value: string };
type Patient = {
  id: string; mrn: string; fullName: string; sex?: string; phone?: string;
  identifiers: Identifier[];
};

function PatientsInner() {
  const { profile } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantId, setTenantId] = useState<string>('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blank = { fullName: '', dob: '', sex: '', phone: '', abha: '', pmjay: '', sms: false };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  // Which hospitals can this user act in? Platform admin -> all; staff -> their memberships.
  useEffect(() => {
    if (!profile) return;
    if (profile.isPlatform) {
      apiGet<Tenant[]>('/platform/tenants').then((t) => { setTenants(t); if (t[0]) setTenantId(t[0].id); }).catch((e) => setError(String(e)));
    } else {
      const t = profile.tenants.map((m) => ({ id: m.tenantId, name: m.tenantName }));
      setTenants(t); if (t[0]) setTenantId(t[0].id);
    }
  }, [profile]);

  async function load() {
    if (!tenantId) return;
    setLoading(true); setError(null);
    try { setPatients(await apiGet<Patient[]>('/patients', tenantId)); }
    catch (e) { setError(String(e)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tenantId]);

  async function register() {
    if (!form.fullName.trim() || !tenantId) return;
    setBusy(true); setError(null);
    try {
      await apiPost('/patients', {
        fullName: form.fullName, dob: form.dob || undefined, sex: form.sex || undefined,
        phone: form.phone || undefined, abha: form.abha || undefined, pmjay: form.pmjay || undefined,
        consents: form.sms ? ['COMMS_SMS'] : [],
      }, tenantId);
      setForm(blank); await load();
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }

  const field = 'rounded-lg border border-line px-3 py-2 text-sm w-full';

  return (
    <div className="space-y-7">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">Patients</h1>
          <p className="text-sm text-ink/60 mt-1">Register and view patients for a hospital.</p>
        </div>
        <label className="text-sm text-ink/60">
          Hospital{' '}
          <select className="rounded-lg border border-line px-3 py-2 text-sm ml-1" value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}>
            {tenants.length === 0 && <option value="">No hospital</option>}
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      </div>

      {/* Register */}
      <div className="rounded-2xl border border-line bg-white p-5">
        <h2 className="font-medium text-ink mb-4">Register a patient</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input className={field} placeholder="Full name *" value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <input className={field} type="date" value={form.dob}
            onChange={(e) => setForm({ ...form, dob: e.target.value })} />
          <select className={field} value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}>
            <option value="">Sex…</option><option value="F">Female</option><option value="M">Male</option><option value="OTHER">Other</option>
          </select>
          <input className={field} placeholder="Phone (+91…)" value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input className={field} placeholder="ABHA / ABDM ID" value={form.abha}
            onChange={(e) => setForm({ ...form, abha: e.target.value })} />
          <input className={field} placeholder="Ayushman (PM-JAY) card" value={form.pmjay}
            onChange={(e) => setForm({ ...form, pmjay: e.target.value })} />
        </div>
        <div className="mt-4 flex items-center gap-6 text-sm text-ink/70">
          <label className="flex items-center gap-2"><input type="checkbox" checked readOnly /> Treatment consent (required)</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.sms}
            onChange={(e) => setForm({ ...form, sms: e.target.checked })} /> SMS communication consent</label>
        </div>
        <button onClick={register} disabled={busy || !form.fullName.trim() || !tenantId}
          className="mt-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 disabled:opacity-50">
          {busy ? 'Registering…' : 'Register patient'}
        </button>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* List */}
      <div className="rounded-2xl border border-line bg-white overflow-hidden">
        {loading ? <div className="p-8 text-center text-sm text-ink/50">Loading…</div>
          : patients.length === 0 ? <div className="p-8 text-center text-sm text-ink/50">No patients yet.</div>
          : (
          <table className="w-full text-sm">
            <thead className="bg-paper text-ink/50 text-xs uppercase tracking-wide">
              <tr><th className="text-left font-medium px-5 py-3">MRN</th>
                <th className="text-left font-medium px-5 py-3">Name</th>
                <th className="text-left font-medium px-5 py-3">Sex</th>
                <th className="text-left font-medium px-5 py-3">Phone</th>
                <th className="text-left font-medium px-5 py-3">Identifiers</th></tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-5 py-3 font-mono text-xs text-ink/70">{p.mrn}</td>
                  <td className="px-5 py-3 font-medium text-ink">{p.fullName}</td>
                  <td className="px-5 py-3 text-ink/70">{p.sex ?? '—'}</td>
                  <td className="px-5 py-3 text-ink/70">{p.phone ?? '—'}</td>
                  <td className="px-5 py-3 text-ink/60 text-xs">
                    {p.identifiers.length ? p.identifiers.map((i) => `${i.system}:${i.value}`).join('  ') : '—'}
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

export default function PatientsPage() {
  return <Protected><PatientsInner /></Protected>;
}
