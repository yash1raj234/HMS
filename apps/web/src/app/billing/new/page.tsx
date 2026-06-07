'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiGet, apiPost } from '@/lib/api';
import { Protected } from '@/components/Protected';

function CreateBillInner() {
  const router = useRouter();
  const { activeTenantId } = useAuth();
  
  const [patients, setPatients] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [items, setItems] = useState<{ catalogId: string; quantity: number }[]>([]);
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeTenantId) return;
    try {
      const [patientsRes, catalogRes] = await Promise.all([
        apiGet<any[]>('/patients', activeTenantId),
        apiGet<any[]>('/billing/catalog', activeTenantId),
      ]);
      setPatients(patientsRes);
      setCatalog(catalogRes);
      
      if (patientsRes.length > 0) setSelectedPatientId(patientsRes[0].id);
    } catch (err) {
      console.error(err);
      alert('Failed to load required data');
    } finally {
      setLoading(false);
    }
  }, [activeTenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatMoney = (minorUnits: number) => `₹${(minorUnits / 100).toFixed(2)}`;

  const addItem = () => {
    if (catalog.length === 0) return;
    setItems([...items, { catalogId: catalog[0].id, quantity: 1 }]);
  };

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  // Calculate live totals
  let subtotal = 0;
  items.forEach(item => {
    const cat = catalog.find(c => c.id === item.catalogId);
    if (cat) subtotal += cat.price * item.quantity;
  });
  const discountAmount = Math.round(parseFloat(discount || '0') * 100);
  const netTotal = Math.max(0, subtotal - discountAmount);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatientId) return alert('Select a patient');
    if (items.length === 0) return alert('Add at least one item');
    
    try {
      setSubmitting(true);
      const res = await apiPost<any>('/billing/bills', {
        patientId: selectedPatientId,
        discount: discountAmount,
        notes,
        items,
      }, activeTenantId);
      router.push(`/billing/${res.id}`);
    } catch (err: any) {
      alert(`Failed to create bill: ${err.message}`);
      setSubmitting(false);
    }
  }

  if (loading) return <div className="p-8 text-ink/60">Loading form...</div>;

  return (
    <div className="mx-auto max-w-4xl px-6 py-8 pb-24">
      <div className="flex items-center justify-between mb-6">
        <Link href="/billing" className="text-sm font-medium text-ink/60 hover:text-ink flex items-center gap-2">
          ← Back to Billing
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-line shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-line bg-paper">
          <h1 className="font-display text-xl text-ink">Create New Invoice</h1>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-8">
          {/* Patient Selection */}
          <div>
            <label className="block text-sm font-medium text-ink/80 mb-2">Select Patient</label>
            <select 
              value={selectedPatientId} onChange={e => setSelectedPatientId(e.target.value)} required
              className="w-full md:w-1/2 px-3 py-2 border border-line rounded-md focus:outline-primary bg-white"
            >
              <option value="">-- Choose Patient --</option>
              {patients.map(p => (
                <option key={p.id} value={p.id}>{p.fullName} (MRN: {p.mrn})</option>
              ))}
            </select>
          </div>

          {/* Line Items */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-medium text-ink/80">Bill Items</label>
              <button type="button" onClick={addItem} className="text-sm font-medium text-primary hover:text-primary-dark">
                + Add Item
              </button>
            </div>
            
            {items.length === 0 ? (
              <div className="p-4 border border-dashed border-line rounded-md text-center text-sm text-ink/50 bg-paper/30">
                No items added. Click "+ Add Item" to begin.
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item, idx) => {
                  const cat = catalog.find(c => c.id === item.catalogId);
                  const rowTotal = cat ? cat.price * item.quantity : 0;
                  
                  return (
                    <div key={idx} className="flex flex-col sm:flex-row gap-3 items-end sm:items-center">
                      <div className="flex-1 w-full">
                        <select 
                          value={item.catalogId} 
                          onChange={e => updateItem(idx, 'catalogId', e.target.value)}
                          className="w-full px-3 py-2 border border-line rounded-md text-sm bg-white"
                        >
                          {catalog.map(c => (
                            <option key={c.id} value={c.id}>{c.name} - {formatMoney(c.price)}</option>
                          ))}
                        </select>
                      </div>
                      <div className="w-24">
                        <input 
                          type="number" min="1" required
                          value={item.quantity}
                          onChange={e => updateItem(idx, 'quantity', parseInt(e.target.value) || 1)}
                          className="w-full px-3 py-2 border border-line rounded-md text-sm"
                        />
                      </div>
                      <div className="w-24 text-right font-medium text-sm text-ink">
                        {formatMoney(rowTotal)}
                      </div>
                      <button type="button" onClick={() => removeItem(idx)} className="text-red-500 hover:text-red-700 px-2">
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Totals & Notes */}
          <div className="border-t border-line pt-6 flex flex-col md:flex-row gap-8">
            <div className="flex-1">
              <label className="block text-sm font-medium text-ink/80 mb-2">Notes / Instructions</label>
              <textarea 
                value={notes} onChange={e => setNotes(e.target.value)}
                rows={3}
                placeholder="Optional notes for the invoice..."
                className="w-full px-3 py-2 border border-line rounded-md text-sm focus:outline-primary"
              />
            </div>
            
            <div className="w-full md:w-64 space-y-3 bg-paper/50 p-4 rounded-lg">
              <div className="flex justify-between text-sm">
                <span className="text-ink/80">Subtotal:</span>
                <span className="font-medium">{formatMoney(subtotal)}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-ink/80">Discount (₹):</span>
                <input 
                  type="number" step="0.01" min="0" 
                  value={discount} onChange={e => setDiscount(e.target.value)}
                  className="w-24 px-2 py-1 text-right border border-line rounded-md"
                />
              </div>
              <div className="flex justify-between text-base font-medium pt-2 border-t border-line">
                <span>Net Total:</span>
                <span className="text-primary">{formatMoney(netTotal)}</span>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end pt-4">
            <button 
              type="submit" disabled={submitting || items.length === 0}
              className="px-6 py-2.5 bg-primary text-white rounded-md font-medium hover:bg-primary-dark disabled:opacity-50 shadow-sm"
            >
              {submitting ? 'Generating Invoice...' : 'Generate Invoice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CreateBillPage() {
  return <Protected><CreateBillInner /></Protected>;
}
