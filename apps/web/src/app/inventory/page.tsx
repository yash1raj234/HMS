'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

export default function InventoryDashboard() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [showAddItem, setShowAddItem] = useState(false);
  const [itemForm, setItemForm] = useState({ name: '', type: 'MEDICINE', unit: 'box' });

  const [restockItemId, setRestockItemId] = useState<string | null>(null);
  const [restockForm, setRestockForm] = useState({ batchNumber: '', expiryDate: '', quantity: 0, unitPrice: 0 });

  const [dispenseItemId, setDispenseItemId] = useState<string | null>(null);
  const [dispenseForm, setDispenseForm] = useState({ quantity: 1, reason: '' });

  async function loadData() {
    if (!tenantId) return;
    setLoading(true); setError(null);
    try {
      const data = await apiGet<any[]>('/inventory/items', tenantId);
      setItems(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, [tenantId]);

  async function handleAddItem() {
    try {
      await apiPost('/inventory/items', itemForm, tenantId);
      setShowAddItem(false);
      setItemForm({ name: '', type: 'MEDICINE', unit: 'box' });
      await loadData();
    } catch (e) { alert(String(e)); }
  }

  async function handleRestock() {
    if (!restockItemId) return;
    try {
      await apiPost('/inventory/batches', { 
        itemId: restockItemId, 
        ...restockForm, 
        quantity: Number(restockForm.quantity),
        unitPrice: Number(restockForm.unitPrice)
      }, tenantId);
      setRestockItemId(null);
      setRestockForm({ batchNumber: '', expiryDate: '', quantity: 0, unitPrice: 0 });
      await loadData();
    } catch (e) { alert(String(e)); }
  }

  async function handleDispense() {
    if (!dispenseItemId) return;
    try {
      await apiPost('/inventory/dispense', { 
        itemId: dispenseItemId, 
        quantity: Number(dispenseForm.quantity),
        reason: dispenseForm.reason
      }, tenantId);
      setDispenseItemId(null);
      setDispenseForm({ quantity: 1, reason: '' });
      await loadData();
    } catch (e) { alert(String(e)); }
  }

  return (
    <Protected allowedRoles={['HOSPITAL_ADMIN', 'INVENTORY_MGR', 'PHARMACIST']}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl text-ink">Inventory & Pharmacy</h1>
            <p className="text-sm text-ink/60 mt-1">Manage medicines, consumables, and stock</p>
          </div>
          <button onClick={() => setShowAddItem(!showAddItem)} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-dark">
            {showAddItem ? 'Cancel' : '+ New Item'}
          </button>
        </div>

        {error && <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">{error}</div>}

        {showAddItem && (
          <div className="bg-white p-5 rounded-xl border border-line flex gap-4 items-end shadow-sm">
            <div className="flex-2 w-full">
              <label className="block text-xs text-ink/60 mb-1">Item Name</label>
              <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={itemForm.name} onChange={e => setItemForm({...itemForm, name: e.target.value})} placeholder="e.g. Paracetamol 500mg" />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Type</label>
              <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white" value={itemForm.type} onChange={e => setItemForm({...itemForm, type: e.target.value})}>
                <option value="MEDICINE">Medicine</option>
                <option value="CONSUMABLE">Consumable</option>
                <option value="EQUIPMENT">Equipment</option>
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs text-ink/60 mb-1">Unit</label>
              <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={itemForm.unit} onChange={e => setItemForm({...itemForm, unit: e.target.value})} placeholder="strip, box, piece" />
            </div>
            <button onClick={handleAddItem} className="px-5 py-2 bg-primary text-white font-medium text-sm rounded-lg hover:bg-primary-dark">Save Item</button>
          </div>
        )}

        <div className="bg-white rounded-xl border border-line overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-line bg-surface/30">
            <h2 className="font-semibold text-ink text-sm">Inventory Master List</h2>
          </div>
          {loading ? (
            <div className="p-5 text-sm text-ink/50">Loading items...</div>
          ) : items.length === 0 ? (
            <div className="p-5 text-center text-ink/50 text-sm">No inventory items found.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-surface/50 text-ink/60 text-xs">
                <tr>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Type</th>
                  <th className="px-5 py-3 font-medium">Stock Level</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map(item => {
                  const totalStock = item.batches?.reduce((acc: number, b: any) => acc + b.quantity, 0) || 0;
                  return (
                    <tr key={item.id} className="hover:bg-surface/30">
                      <td className="px-5 py-4 font-medium text-ink">{item.name}</td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-0.5 rounded-full bg-paper border border-line text-xs font-medium text-ink/70">
                          {item.type}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`font-semibold ${totalStock > 20 ? 'text-green-600' : totalStock > 0 ? 'text-orange-600' : 'text-red-600'}`}>
                          {totalStock} {item.unit}s
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex justify-end gap-3">
                          <button onClick={() => setRestockItemId(item.id)} className="text-xs text-primary font-medium hover:underline">Restock</button>
                          <button onClick={() => setDispenseItemId(item.id)} disabled={totalStock === 0} className={`text-xs font-medium ${totalStock === 0 ? 'text-ink/30 cursor-not-allowed' : 'text-red-600 hover:underline'}`}>Dispense</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Modals for Restock / Dispense */}
        {restockItemId && (
          <div className="fixed inset-0 bg-ink/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
              <h2 className="text-lg font-semibold text-ink mb-4">Restock Item (Add Batch)</h2>
              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-xs text-ink/60 mb-1">Batch Number</label>
                    <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={restockForm.batchNumber} onChange={e => setRestockForm({...restockForm, batchNumber: e.target.value})} placeholder="B-12345" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-ink/60 mb-1">Expiry Date</label>
                    <input type="date" className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={restockForm.expiryDate} onChange={e => setRestockForm({...restockForm, expiryDate: e.target.value})} />
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-xs text-ink/60 mb-1">Quantity</label>
                    <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={restockForm.quantity} onChange={e => setRestockForm({...restockForm, quantity: Number(e.target.value)})} min="1" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-ink/60 mb-1">Unit Price ($)</label>
                    <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={restockForm.unitPrice} onChange={e => setRestockForm({...restockForm, unitPrice: Number(e.target.value)})} min="0" step="0.01" />
                  </div>
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={handleRestock} className="flex-1 bg-primary text-white py-2 rounded-lg text-sm font-medium hover:bg-primary-dark">Add Stock</button>
                  <button onClick={() => setRestockItemId(null)} className="flex-1 bg-surface text-ink border border-line py-2 rounded-lg text-sm font-medium hover:bg-paper">Cancel</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {dispenseItemId && (
          <div className="fixed inset-0 bg-ink/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl">
              <h2 className="text-lg font-semibold text-ink mb-4">Manual Dispense</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-ink/60 mb-1">Quantity to Dispense</label>
                  <input type="number" className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={dispenseForm.quantity} onChange={e => setDispenseForm({...dispenseForm, quantity: Number(e.target.value)})} min="1" />
                </div>
                <div>
                  <label className="block text-xs text-ink/60 mb-1">Reason / Patient Info</label>
                  <input className="w-full border border-line rounded-lg px-3 py-2 text-sm" value={dispenseForm.reason} onChange={e => setDispenseForm({...dispenseForm, reason: e.target.value})} placeholder="Ward 3 supply" />
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={handleDispense} className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700">Dispense</button>
                  <button onClick={() => setDispenseItemId(null)} className="flex-1 bg-surface text-ink border border-line py-2 rounded-lg text-sm font-medium hover:bg-paper">Cancel</button>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </Protected>
  );
}
