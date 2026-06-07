'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

type PrescriptionItem = {
  id: string; drugName: string; dosage: string; frequency: string;
  duration: string; route?: string; instructions?: string; quantity?: number;
};
type Prescription = {
  id: string; status: string; notes?: string; items: PrescriptionItem[]; createdAt: string;
  encounter: {
    id: string; patient: { fullName: string; mrn: string; phone?: string; };
    provider?: { user: { fullName: string; } };
  }
};

function PharmacyInner() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dispenseBusy, setDispenseBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<Prescription[]>('/pharmacy/prescriptions?status=FINALIZED', tenantId);
      setPrescriptions(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { load(); }, [load]);

  async function dispenseAndBill(rx: Prescription) {
    if (!confirm(`Generate a bill for ${rx.encounter.patient.fullName}?`)) return;
    setDispenseBusy(rx.id);
    setError(null);
    try {
      await apiPost(`/pharmacy/prescriptions/${rx.id}/dispense`, {}, tenantId);
      await load();
      alert(`Prescription dispensed and bill generated successfully!`);
    } catch (e) {
      setError(String(e));
    } finally {
      setDispenseBusy(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-3xl text-ink">Pharmacy Dashboard</h1>
          <p className="text-ink/60 mt-1">Pending Prescriptions & Billing</p>
        </div>
        <button onClick={load} className="rounded-lg bg-paper border border-line px-4 py-2 text-sm hover:bg-white transition-colors">
          Refresh List
        </button>
      </div>

      {error && <div className="mb-6 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</div>}

      {loading ? (
        <div className="text-sm text-ink/50">Loading prescriptions...</div>
      ) : prescriptions.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white p-12 text-center">
          <div className="text-4xl mb-3">💊</div>
          <h3 className="font-medium text-ink">No Pending Prescriptions</h3>
          <p className="text-sm text-ink/60 mt-1">All incoming finalized prescriptions have been handled.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {prescriptions.map(rx => (
            <div key={rx.id} className="rounded-2xl border border-line bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-4 bg-paper flex items-center justify-between border-b border-line">
                <div>
                  <div className="font-medium text-ink text-lg">{rx.encounter.patient.fullName} <span className="text-sm font-normal text-ink/50">({rx.encounter.patient.mrn})</span></div>
                  <div className="text-sm text-ink/60 mt-0.5">
                    Dr. {rx.encounter.provider?.user.fullName || '—'} · {new Date(rx.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${rx.status === 'FINALIZED' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{rx.status}</span>
                  {rx.status === 'FINALIZED' && (
                    <button 
                      onClick={() => dispenseAndBill(rx)}
                      disabled={dispenseBusy === rx.id}
                      className="rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 transition-colors disabled:opacity-50">
                      {dispenseBusy === rx.id ? 'Processing...' : 'Dispense & Bill'}
                    </button>
                  )}
                </div>
              </div>
              <div className="p-0">
                <table className="w-full text-sm">
                  <thead className="text-xs text-ink/50 bg-gray-50/50">
                    <tr>
                      <th className="text-left px-5 py-3 font-medium">Drug</th>
                      <th className="text-left px-5 py-3 font-medium">Dosage</th>
                      <th className="text-left px-5 py-3 font-medium">Frequency</th>
                      <th className="text-left px-5 py-3 font-medium">Duration</th>
                      <th className="text-left px-5 py-3 font-medium">Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rx.items.map(item => (
                      <tr key={item.id} className="border-t border-line">
                        <td className="px-5 py-3 font-medium text-ink">{item.drugName}</td>
                        <td className="px-5 py-3 text-ink/70">{item.dosage}</td>
                        <td className="px-5 py-3 text-ink/70">{item.frequency}</td>
                        <td className="px-5 py-3 text-ink/70">{item.duration}</td>
                        <td className="px-5 py-3 text-ink/70">{item.quantity || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rx.notes && (
                <div className="px-5 py-3 border-t border-line bg-amber-50/50 text-sm text-amber-800">
                  <span className="font-medium mr-2">Instructions:</span>{rx.notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PharmacyPage() {
  return <Protected><PharmacyInner /></Protected>;
}
