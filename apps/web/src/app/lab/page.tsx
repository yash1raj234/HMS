'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPatch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

export default function LabDashboard() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';

  const [orders, setOrders] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [showAddCatalog, setShowAddCatalog] = useState(false);
  const [catalogForm, setCatalogForm] = useState({ code: '', name: '', price: 0 });

  const [showAddOrder, setShowAddOrder] = useState(false);
  const [orderForm, setOrderForm] = useState({ patientId: '', testId: '', notes: '' });

  const [resultingOrderId, setResultingOrderId] = useState<string | null>(null);
  const [resultForm, setResultForm] = useState({ testName: '', value: '', unit: '', refRange: '', notes: '' });

  async function loadData() {
    if (!tenantId) return;
    setLoading(true); setError(null);
    try {
      const [o, c, p] = await Promise.all([
        apiGet<any[]>('/lab/orders', tenantId),
        apiGet<any[]>('/lab/catalog', tenantId),
        apiGet<any[]>('/patients', tenantId)
      ]);
      setOrders(o);
      setCatalog(c);
      setPatients(p);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, [tenantId]);

  async function handleAddCatalog() {
    try {
      await apiPost('/lab/catalog', { ...catalogForm, price: Number(catalogForm.price) }, tenantId);
      setShowAddCatalog(false);
      setCatalogForm({ code: '', name: '', price: 0 });
      await loadData();
    } catch (e) { alert(String(e)); }
  }

  async function handleAddOrder() {
    try {
      await apiPost('/lab/orders', orderForm, tenantId);
      setShowAddOrder(false);
      setOrderForm({ patientId: '', testId: '', notes: '' });
      await loadData();
    } catch (e) { alert(String(e)); }
  }

  async function updateStatus(id: string, status: string) {
    try {
      await apiPatch(`/lab/orders/${id}/status`, { status }, tenantId);
      await loadData();
    } catch (e) { alert(String(e)); }
  }

  async function handleAddResult() {
    if (!resultingOrderId) return;
    try {
      await apiPost(`/lab/orders/${resultingOrderId}/results`, resultForm, tenantId);
      await updateStatus(resultingOrderId, 'COMPLETED');
      setResultingOrderId(null);
      setResultForm({ testName: '', value: '', unit: '', refRange: '', notes: '' });
    } catch (e) { alert(String(e)); }
  }

  return (
    <Protected allowedRoles={['HOSPITAL_ADMIN', 'DOCTOR', 'LAB_TECH']}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl text-ink">Lab & Diagnostics</h1>
            <p className="text-sm text-ink/60 mt-1">Manage lab orders and test catalog</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowAddCatalog(!showAddCatalog)} className="px-4 py-2 bg-surface border border-line text-ink text-sm font-medium rounded-lg hover:bg-paper">
              {showAddCatalog ? 'Close Catalog' : 'Manage Catalog'}
            </button>
            <button onClick={() => setShowAddOrder(!showAddOrder)} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-dark">
              {showAddOrder ? 'Cancel Order' : '+ New Order'}
            </button>
          </div>
        </div>

        {error && <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">{error}</div>}

        {showAddCatalog && (
          <div className="bg-white p-5 rounded-xl border border-line flex gap-4 items-end shadow-sm">
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Test Code</label>
              <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={catalogForm.code} onChange={e => setCatalogForm({...catalogForm, code: e.target.value})} placeholder="e.g. CBC-01" />
            </div>
            <div className="flex-2 w-full">
              <label className="block text-xs text-ink/60 mb-1">Test Name</label>
              <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={catalogForm.name} onChange={e => setCatalogForm({...catalogForm, name: e.target.value})} placeholder="Complete Blood Count" />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Price ($)</label>
              <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={catalogForm.price} onChange={e => setCatalogForm({...catalogForm, price: Number(e.target.value)})} min="0" />
            </div>
            <button onClick={handleAddCatalog} className="px-5 py-2 bg-primary text-white font-medium text-sm rounded-lg hover:bg-primary-dark">Add to Catalog</button>
          </div>
        )}

        {showAddOrder && (
          <div className="bg-white p-5 rounded-xl border border-line flex gap-4 items-end shadow-sm">
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Patient</label>
              <select className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={orderForm.patientId} onChange={e => setOrderForm({...orderForm, patientId: e.target.value})}>
                <option value="">Select Patient...</option>
                {patients.map(p => <option key={p.id} value={p.id}>{p.fullName}</option>)}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Test</label>
              <select className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={orderForm.testId} onChange={e => setOrderForm({...orderForm, testId: e.target.value})}>
                <option value="">Select Test...</option>
                {catalog.map(c => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            </div>
            <div className="flex-2 w-full">
              <label className="block text-xs text-ink/60 mb-1">Notes</label>
              <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={orderForm.notes} onChange={e => setOrderForm({...orderForm, notes: e.target.value})} placeholder="Fasting required..." />
            </div>
            <button onClick={handleAddOrder} className="px-5 py-2 bg-primary text-white font-medium text-sm rounded-lg hover:bg-primary-dark">Place Order</button>
          </div>
        )}

        <div className="bg-white rounded-xl border border-line overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-line bg-surface/30">
            <h2 className="font-semibold text-ink text-sm">Lab Orders</h2>
          </div>
          {loading ? (
            <div className="p-5 text-sm text-ink/50">Loading orders...</div>
          ) : orders.length === 0 ? (
            <div className="p-5 text-center text-ink/50 text-sm">No lab orders found.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-surface/50 text-ink/60 text-xs">
                <tr>
                  <th className="px-5 py-3 font-medium">Patient</th>
                  <th className="px-5 py-3 font-medium">Test</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map(o => (
                  <tr key={o.id} className="hover:bg-surface/30">
                    <td className="px-5 py-4 font-medium text-ink">{o.patient?.fullName ?? 'Unknown'}</td>
                    <td className="px-5 py-4 text-ink/80">{o.test.name}</td>
                    <td className="px-5 py-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        o.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                        o.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' :
                        'bg-orange-100 text-orange-700'
                      }`}>
                        {o.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-ink/60">{new Date(o.createdAt).toLocaleDateString()}</td>
                    <td className="px-5 py-4">
                      <div className="flex gap-2">
                        {o.status === 'PENDING' && (
                          <button onClick={() => updateStatus(o.id, 'IN_PROGRESS')} className="text-xs text-blue-600 hover:underline">Start Processing</button>
                        )}
                        {o.status === 'IN_PROGRESS' && resultingOrderId !== o.id && (
                          <button onClick={() => {
                            setResultingOrderId(o.id);
                            setResultForm({ ...resultForm, testName: o.test.name });
                          }} className="text-xs text-green-600 hover:underline">Enter Results</button>
                        )}
                        {o.status === 'COMPLETED' && (
                          <span className="text-xs text-ink/40">Done</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {resultingOrderId && (
          <div className="fixed inset-0 bg-ink/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
              <h2 className="text-lg font-semibold text-ink mb-4">Enter Test Results</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-ink/60 mb-1">Result Value</label>
                  <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={resultForm.value} onChange={e => setResultForm({...resultForm, value: e.target.value})} placeholder="e.g. 14.5" />
                </div>
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-xs text-ink/60 mb-1">Unit</label>
                    <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={resultForm.unit} onChange={e => setResultForm({...resultForm, unit: e.target.value})} placeholder="g/dL" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-ink/60 mb-1">Ref Range</label>
                    <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={resultForm.refRange} onChange={e => setResultForm({...resultForm, refRange: e.target.value})} placeholder="12.0 - 15.5" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-ink/60 mb-1">Notes</label>
                  <textarea className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={resultForm.notes} onChange={e => setResultForm({...resultForm, notes: e.target.value})} rows={2}></textarea>
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={handleAddResult} className="flex-1 bg-primary text-white py-2 rounded-lg text-sm font-medium hover:bg-primary-dark">Save & Complete</button>
                  <button onClick={() => setResultingOrderId(null)} className="flex-1 bg-surface text-ink border border-line py-2 rounded-lg text-sm font-medium hover:bg-paper">Cancel</button>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </Protected>
  );
}
