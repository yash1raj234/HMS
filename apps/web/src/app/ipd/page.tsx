'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

export default function IpdDashboard() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';

  const [wards, setWards] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [showAddWard, setShowAddWard] = useState(false);
  const [wardForm, setWardForm] = useState({ name: '', type: 'GENERAL', totalBeds: 10 });

  const [admittingBedId, setAdmittingBedId] = useState<string | null>(null);
  const [admitForm, setAdmitForm] = useState({ patientId: '', chiefComplaint: '' });

  async function loadData() {
    if (!tenantId) return;
    setLoading(true); setError(null);
    try {
      const [w, p] = await Promise.all([
        apiGet<any[]>('/ipd/wards', tenantId),
        apiGet<any[]>('/patients', tenantId)
      ]);
      setWards(w);
      setPatients(p);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, [tenantId]);

  async function handleAddWard() {
    try {
      await apiPost('/ipd/wards', { ...wardForm, totalBeds: Number(wardForm.totalBeds) }, tenantId);
      setShowAddWard(false);
      setWardForm({ name: '', type: 'GENERAL', totalBeds: 10 });
      await loadData();
    } catch (e) {
      alert(String(e));
    }
  }

  async function handleAdmit() {
    if (!admittingBedId || !admitForm.patientId) return;
    try {
      await apiPost('/ipd/admit', { bedId: admittingBedId, ...admitForm }, tenantId);
      setAdmittingBedId(null);
      setAdmitForm({ patientId: '', chiefComplaint: '' });
      await loadData();
    } catch (e) {
      alert(String(e));
    }
  }

  async function handleDischarge(admissionId: string) {
    if (!confirm('Are you sure you want to discharge this patient?')) return;
    try {
      await apiPost(`/ipd/admissions/${admissionId}/discharge`, {}, tenantId);
      await loadData();
    } catch (e) {
      alert(String(e));
    }
  }

  return (
    <Protected allowedRoles={['HOSPITAL_ADMIN', 'DOCTOR', 'NURSE']}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl text-ink">IPD Dashboard</h1>
            <p className="text-sm text-ink/60 mt-1">Manage wards, beds, and admissions</p>
          </div>
          <button onClick={() => setShowAddWard(!showAddWard)} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-dark">
            {showAddWard ? 'Cancel' : '+ Add Ward'}
          </button>
        </div>

        {error && <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">{error}</div>}

        {showAddWard && (
          <div className="bg-white p-5 rounded-xl border border-line flex gap-4 items-end shadow-sm">
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Ward Name</label>
              <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={wardForm.name} onChange={e => setWardForm({...wardForm, name: e.target.value})} placeholder="e.g. North Wing" />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Ward Type</label>
              <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={wardForm.type} onChange={e => setWardForm({...wardForm, type: e.target.value})}>
                <option value="GENERAL">General</option>
                <option value="ICU">ICU</option>
                <option value="PRIVATE">Private</option>
                <option value="PEDIATRICS">Pediatrics</option>
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Total Beds</label>
              <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={wardForm.totalBeds} onChange={e => setWardForm({...wardForm, totalBeds: Number(e.target.value)})} min="1" />
            </div>
            <button onClick={handleAddWard} className="px-5 py-2 bg-primary text-white font-medium text-sm rounded-lg hover:bg-primary-dark">Save</button>
          </div>
        )}

        {loading ? (
          <div className="text-sm text-ink/50">Loading wards...</div>
        ) : wards.length === 0 ? (
          <div className="text-center py-10 bg-white border border-line rounded-xl text-ink/60 text-sm">
            No wards found. Click "+ Add Ward" to create one.
          </div>
        ) : (
          <div className="space-y-8">
            {wards.map((ward) => {
              const occupied = ward.beds.filter((b: any) => b.status === 'OCCUPIED').length;
              return (
                <div key={ward.id} className="bg-white rounded-xl border border-line shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-line bg-surface/30 flex justify-between items-center">
                    <div>
                      <h2 className="font-semibold text-ink">{ward.name} <span className="text-xs font-normal text-ink/50 ml-2 px-2 py-0.5 bg-paper rounded-full border border-line">{ward.type}</span></h2>
                      <p className="text-xs text-ink/60 mt-1">{occupied} / {ward.beds.length} Beds Occupied</p>
                    </div>
                  </div>
                  <div className="p-5 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {ward.beds.map((bed: any) => {
                      const isOccupied = bed.status === 'OCCUPIED';
                      const activeAdmission = bed.admissions?.[0];
                      const isAdmittingThis = admittingBedId === bed.id;

                      return (
                        <div key={bed.id} className={`border rounded-lg p-3 relative flex flex-col ${isOccupied ? 'border-red-200 bg-red-50/30' : 'border-green-200 bg-green-50/30'}`}>
                          <div className="flex justify-between items-start mb-2">
                            <span className="font-medium text-ink text-sm">{bed.bedNumber}</span>
                            <span className={`w-2.5 h-2.5 rounded-full ${isOccupied ? 'bg-red-500' : 'bg-green-500'}`}></span>
                          </div>
                          
                          {isOccupied && activeAdmission ? (
                            <div className="flex-1 flex flex-col justify-between">
                              <div>
                                <p className="text-xs font-medium text-ink truncate">{activeAdmission.patient.fullName}</p>
                                <p className="text-[10px] text-ink/60 truncate mt-0.5" title={activeAdmission.patient.mrn}>MRN: {activeAdmission.patient.mrn}</p>
                              </div>
                              <button onClick={() => handleDischarge(activeAdmission.id)} className="mt-3 w-full py-1.5 border border-red-200 text-red-600 rounded bg-white hover:bg-red-50 text-xs font-medium transition-colors">
                                Discharge
                              </button>
                            </div>
                          ) : isAdmittingThis ? (
                            <div className="flex-1 flex flex-col gap-2 mt-1">
                              <select className="w-full text-xs border border-line rounded px-1.5 py-1" value={admitForm.patientId} onChange={e => setAdmitForm({...admitForm, patientId: e.target.value})}>
                                <option value="">Select Patient...</option>
                                {patients.map(p => <option key={p.id} value={p.id}>{p.fullName}</option>)}
                              </select>
                              <input placeholder="Complaint..." className="w-full text-xs border border-line rounded px-1.5 py-1" value={admitForm.chiefComplaint} onChange={e => setAdmitForm({...admitForm, chiefComplaint: e.target.value})} />
                              <div className="flex gap-1">
                                <button onClick={handleAdmit} className="flex-1 py-1 bg-green-600 text-white text-[10px] font-medium rounded hover:bg-green-700">Save</button>
                                <button onClick={() => setAdmittingBedId(null)} className="flex-1 py-1 bg-surface text-ink text-[10px] font-medium rounded border border-line hover:bg-paper">Cancel</button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex-1 flex flex-col justify-end">
                              <p className="text-xs text-green-700 mb-3">Available</p>
                              <button onClick={() => setAdmittingBedId(bed.id)} className="w-full py-1.5 bg-white border border-green-200 text-green-700 rounded hover:bg-green-50 text-xs font-medium transition-colors">
                                Admit Patient
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Protected>
  );
}
