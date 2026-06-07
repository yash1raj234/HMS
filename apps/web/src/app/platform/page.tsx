'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { Protected } from '@/components/Protected';

type Plan = { code: string; name: string };
type Tenant = { id: string; name: string; slug: string; status: string; subscription?: { plan?: Plan } };

function PlatformInner() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', slug: '', planCode: 'STARTER' });
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true); setError(null);
    try { setTenants(await apiGet<Tenant[]>('/platform/tenants')); }
    catch (e) { setError(String(e)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function create() {
    if (!form.name || !form.slug) return;
    setBusy(true); setError(null);
    try { await apiPost('/platform/tenants', form); setForm({ name: '', slug: '', planCode: 'STARTER' }); await load(); }
    catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }

  async function toggle(id: string, status: string) {
    const action = status === 'ACTIVE' ? 'suspend' : 'activate';
    try { await apiPost(`/platform/tenants/${id}/${action}`, {}); await load(); }
    catch (e) { setError(String(e)); }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl text-ink">Hospitals</h1>
        <p className="text-sm text-ink/60 mt-1">Provision and manage tenant hospitals on the platform.</p>
      </div>

      {/* Create */}
      <div className="rounded-2xl border border-line bg-white p-5">
        <h2 className="font-medium text-ink mb-4">Provision a hospital</h2>
        <div className="grid sm:grid-cols-4 gap-3">
          <input className="rounded-lg border border-line px-3 py-2 text-sm sm:col-span-2"
            placeholder="Hospital name" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') })} />
          <input className="rounded-lg border border-line px-3 py-2 text-sm"
            placeholder="slug" value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          <select className="rounded-lg border border-line px-3 py-2 text-sm"
            value={form.planCode} onChange={(e) => setForm({ ...form, planCode: e.target.value })}>
            {['STARTER','GROWTH','PROFESSIONAL','ENTERPRISE'].map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        <button onClick={create} disabled={busy}
          className="mt-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 disabled:opacity-50">
          {busy ? 'Creating…' : 'Create hospital'}
        </button>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* List */}
      <div className="rounded-2xl border border-line bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-ink/50">Loading…</div>
        ) : tenants.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink/50">No hospitals yet. Provision one above.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-paper text-ink/50 text-xs uppercase tracking-wide">
              <tr><th className="text-left font-medium px-5 py-3">Hospital</th>
                <th className="text-left font-medium px-5 py-3">Plan</th>
                <th className="text-left font-medium px-5 py-3">Status</th>
                <th className="px-5 py-3"></th></tr>
            </thead>
            <tbody>
              {tenants.map((t) => (
                <tr key={t.id} className="border-t border-line">
                  <td className="px-5 py-3">
                    <div className="font-medium text-ink">{t.name}</div>
                    <div className="text-xs text-ink/40">{t.slug}</div>
                  </td>
                  <td className="px-5 py-3 text-ink/70">{t.subscription?.plan?.code ?? '—'}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${t.status === 'ACTIVE' ? 'bg-primary/10 text-primary-dark' : 'bg-amber-100 text-amber-700'}`}>{t.status}</span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button onClick={() => toggle(t.id, t.status)} className="text-xs text-primary-dark hover:underline">
                      {t.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                    </button>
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

export default function PlatformPage() {
  return <Protected requirePlatform><PlatformInner /></Protected>;
}
