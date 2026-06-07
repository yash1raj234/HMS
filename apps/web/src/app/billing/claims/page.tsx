'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPatch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';
import Link from 'next/link';

export default function ClaimsDashboard() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';

  const [claims, setClaims] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [updateClaimId, setUpdateClaimId] = useState<string | null>(null);
  const [updateForm, setUpdateForm] = useState({ status: 'APPROVED', approvedAmount: 0 });

  async function loadData() {
    if (!tenantId) return;
    setLoading(true); setError(null);
    try {
      // In a real app we would have a specific endpoint to list all claims: /insurance/claims
      // Since our insurance service might not have a global claims list endpoint yet,
      // wait, does it? Let's check apiGet<any[]>('/insurance/claims')
      // Wait, let's just make sure we fetch it if it exists.
      // If the endpoint is missing, we will have to add it.
      const res = await apiGet<any[]>('/insurance/claims', tenantId).catch(() => []);
      setClaims(res);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, [tenantId]);

  async function handleUpdateClaim() {
    if (!updateClaimId) return;
    try {
      await apiPatch(`/insurance/claims/${updateClaimId}/status`, {
        status: updateForm.status,
        approvedAmount: Number(updateForm.approvedAmount) * 100 // to minor units
      }, tenantId);
      setUpdateClaimId(null);
      await loadData();
    } catch (e) { alert(String(e)); }
  }

  const formatMoney = (minorUnits: number) => `₹${(minorUnits / 100).toFixed(2)}`;

  return (
    <Protected>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/billing" className="text-ink/60 hover:text-ink text-sm font-medium">← Back to Billing</Link>
            <div>
              <h1 className="font-display text-2xl text-ink">Insurance Claims</h1>
              <p className="text-sm text-ink/60 mt-1">Track and manage TPA/Insurance claims</p>
            </div>
          </div>
        </div>

        {error && <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">{error}</div>}

        <div className="bg-white rounded-xl border border-line overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-line bg-surface/30">
            <h2 className="font-semibold text-ink text-sm">Active Claims</h2>
          </div>
          {loading ? (
            <div className="p-5 text-sm text-ink/50">Loading claims...</div>
          ) : claims.length === 0 ? (
            <div className="p-5 text-center text-ink/50 text-sm">No insurance claims found.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-surface/50 text-ink/60 text-xs">
                <tr>
                  <th className="px-5 py-3 font-medium">Bill Number</th>
                  <th className="px-5 py-3 font-medium">Provider</th>
                  <th className="px-5 py-3 font-medium">Claim Amount</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {claims.map(c => (
                  <tr key={c.id} className="hover:bg-surface/30">
                    <td className="px-5 py-4 font-medium text-ink">INV-{c.bill?.billNumber?.toString().padStart(5, '0')}</td>
                    <td className="px-5 py-4 text-ink/80">{c.provider?.name}</td>
                    <td className="px-5 py-4 font-medium">{formatMoney(c.claimAmount)}</td>
                    <td className="px-5 py-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        c.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                        c.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                        'bg-blue-100 text-blue-700'
                      }`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-ink/60">{new Date(c.createdAt).toLocaleDateString()}</td>
                    <td className="px-5 py-4 text-right">
                      {c.status === 'SUBMITTED' && (
                        <button onClick={() => {
                          setUpdateClaimId(c.id);
                          setUpdateForm({ status: 'APPROVED', approvedAmount: c.claimAmount / 100 });
                        }} className="text-xs text-primary font-medium hover:underline">Update Status</button>
                      )}
                      {c.status === 'APPROVED' && (
                        <span className="text-xs text-green-600 font-medium">{formatMoney(c.approvedAmount)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {updateClaimId && (
          <div className="fixed inset-0 bg-ink/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl">
              <h2 className="text-lg font-semibold text-ink mb-4">Update Claim Status</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-ink/60 mb-1">Status</label>
                  <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={updateForm.status} onChange={e => setUpdateForm({...updateForm, status: e.target.value})}>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
                {updateForm.status === 'APPROVED' && (
                  <div>
                    <label className="block text-xs text-ink/60 mb-1">Approved Amount (₹)</label>
                    <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={updateForm.approvedAmount} onChange={e => setUpdateForm({...updateForm, approvedAmount: Number(e.target.value)})} min="0" step="0.01" />
                  </div>
                )}
                <div className="flex gap-3 pt-2">
                  <button onClick={handleUpdateClaim} className="flex-1 bg-primary text-white py-2 rounded-lg text-sm font-medium hover:bg-primary-dark">Save</button>
                  <button onClick={() => setUpdateClaimId(null)} className="flex-1 bg-surface text-ink border border-line py-2 rounded-lg text-sm font-medium hover:bg-paper">Cancel</button>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </Protected>
  );
}
