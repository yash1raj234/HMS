'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';
import { UserRole } from '@/lib/api'; // Or just hardcode the roles

const ROLES = ['HOSPITAL_ADMIN', 'DOCTOR', 'RECEPTION', 'NURSE', 'LAB_TECH', 'INVENTORY_MGR', 'BILLING'];

export default function StaffManagementPage() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';

  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({ email: '', fullName: '', password: '', roles: [] as string[] });
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!tenantId) return;
    setLoading(true); setError(null);
    try {
      const data = await apiGet<any[]>('/staff', tenantId);
      setStaff(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [tenantId]);

  async function invite() {
    if (!form.email || !form.fullName || !form.password || form.roles.length === 0) {
      setError('Please fill all fields and select at least one role');
      return;
    }
    setBusy(true); setError(null);
    try {
      await apiPost('/staff', form, tenantId);
      setForm({ email: '', fullName: '', password: '', roles: [] });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  function toggleRole(role: string) {
    setForm(f => ({
      ...f,
      roles: f.roles.includes(role) ? f.roles.filter(r => r !== role) : [...f.roles, role]
    }));
  }

  return (
    <Protected allowedRoles={['HOSPITAL_ADMIN']}>
      <div className="space-y-8">
        <div>
          <h1 className="font-display text-2xl text-ink">Staff Management</h1>
          <p className="text-sm text-ink/60 mt-1">Manage users and roles within this hospital.</p>
        </div>

        {error && <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl border border-line overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-line bg-surface/30">
                <h2 className="font-semibold text-ink text-sm">Current Staff Members</h2>
              </div>
              {loading ? (
                <div className="p-5 text-sm text-ink/50">Loading staff...</div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface/50 text-ink/60 text-xs">
                    <tr>
                      <th className="px-5 py-3 font-medium">Name</th>
                      <th className="px-5 py-3 font-medium">Email</th>
                      <th className="px-5 py-3 font-medium">Roles</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {staff.map(s => (
                      <tr key={s.id} className="hover:bg-surface/30">
                        <td className="px-5 py-3 font-medium text-ink">{s.user.fullName}</td>
                        <td className="px-5 py-3 text-ink/70">{s.user.email}</td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap gap-1">
                            {s.roles.map((r: string) => (
                              <span key={r} className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full font-medium">
                                {r.replace('_', ' ')}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {staff.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-5 py-4 text-center text-ink/50 text-sm">No staff members found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-line p-5 shadow-sm h-fit">
            <h2 className="font-semibold text-ink text-sm mb-4">Invite New Staff</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-ink/60 mb-1">Full Name</label>
                <input className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-ink/60 mb-1">Email</label>
                <input type="email" className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-ink/60 mb-1">Password</label>
                <input type="password" className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                  value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-ink/60 mb-2 mt-2">Roles</label>
                <div className="flex flex-wrap gap-2">
                  {ROLES.map(role => {
                    const active = form.roles.includes(role);
                    return (
                      <button key={role} onClick={() => toggleRole(role)}
                        className={`px-3 py-1 text-xs rounded-full border transition-colors ${active ? 'bg-primary border-primary text-white' : 'bg-surface border-line text-ink/70 hover:border-primary/50'}`}>
                        {role.replace('_', ' ')}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button onClick={invite} disabled={busy}
                className="w-full rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium py-2.5 mt-2 disabled:opacity-50">
                {busy ? 'Inviting...' : 'Invite User'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Protected>
  );
}
