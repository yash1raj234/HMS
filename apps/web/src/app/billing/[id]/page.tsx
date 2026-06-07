'use client';
import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiGet, apiPost } from '@/lib/api';
import { Protected } from '@/components/Protected';

function InvoiceInner() {
  const params = useParams();
  const router = useRouter();
  const { activeTenantId } = useAuth();
  const [bill, setBill] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Payment Form State
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [payRef, setPayRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadBill = useCallback(async () => {
    if (!activeTenantId || !params.id) return;
    try {
      setLoading(true);
      const data = await apiGet<any>(`/billing/bills/${params.id}`, activeTenantId);
      setBill(data);
    } catch (err) {
      console.error(err);
      alert('Failed to load invoice');
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, params.id]);

  useEffect(() => {
    loadBill();
  }, [loadBill]);

  const formatMoney = (minorUnits: number) => `₹${(minorUnits / 100).toFixed(2)}`;

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payAmount || isNaN(Number(payAmount))) return alert('Invalid amount');
    
    try {
      setSubmitting(true);
      // Convert to minor units
      const amountMinor = Math.round(parseFloat(payAmount) * 100);
      
      await apiPost(`/billing/bills/${params.id}/payments`, {
        amount: amountMinor,
        method: payMethod,
        transactionId: payRef || undefined,
      }, activeTenantId);
      
      setShowPaymentForm(false);
      setPayAmount('');
      setPayRef('');
      await loadBill(); // refresh data
    } catch (err: any) {
      alert(`Payment failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="p-8 text-ink/60">Loading invoice...</div>;
  if (!bill) return <div className="p-8 text-red-500">Invoice not found</div>;

  const previouslyPaid = bill.payments.reduce((sum: number, p: any) => sum + p.amount, 0);
  const balance = bill.netAmount - previouslyPaid;

  return (
    <div className="mx-auto max-w-4xl px-6 py-8 pb-24">
      {/* Header Actions */}
      <div className="flex items-center justify-between mb-6">
        <Link href="/billing" className="text-sm font-medium text-ink/60 hover:text-ink flex items-center gap-2">
          ← Back to Billing
        </Link>
        <button onClick={() => window.print()} className="px-4 py-2 border border-line rounded-md text-sm font-medium hover:bg-paper transition-colors shadow-sm">
          Print Invoice
        </button>
      </div>

      {/* Invoice Document */}
      <div className="bg-white rounded-xl border border-line shadow-sm overflow-hidden mb-8" id="printable-invoice">
        {/* Invoice Header */}
        <div className="p-8 border-b border-line flex justify-between items-start bg-paper/30">
          <div>
            <h1 className="font-display text-3xl text-primary mb-2">INVOICE</h1>
            <p className="font-mono text-ink/80 font-medium">INV-{bill.billNumber.toString().padStart(5, '0')}</p>
            <p className="text-sm text-ink/60 mt-1">Date: {new Date(bill.createdAt).toLocaleDateString()}</p>
            <div className="mt-4">
              <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                bill.status === 'PAID' ? 'bg-green-100 text-green-700' :
                bill.status === 'PARTIAL' ? 'bg-yellow-100 text-yellow-700' :
                'bg-red-100 text-red-700'
              }`}>
                {bill.status}
              </span>
            </div>
          </div>
          <div className="text-right text-sm">
            <p className="font-medium text-ink text-base mb-1">Bill To:</p>
            <p className="text-ink/80">{bill.patient.fullName}</p>
            <p className="text-ink/60">MRN: {bill.patient.mrn}</p>
            {bill.encounter && (
              <p className="text-ink/60 mt-2">Visit: {bill.encounter.type} (Token #{bill.encounter.tokenNumber})</p>
            )}
          </div>
        </div>

        {/* Line Items */}
        <div className="p-8 border-b border-line">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-ink/60">
                <th className="pb-3 font-medium">Description</th>
                <th className="pb-3 font-medium text-right w-24">Qty</th>
                <th className="pb-3 font-medium text-right w-32">Unit Price</th>
                <th className="pb-3 font-medium text-right w-32">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/50">
              {bill.items.map((item: any) => (
                <tr key={item.id}>
                  <td className="py-4 text-ink">{item.name}</td>
                  <td className="py-4 text-ink text-right">{item.quantity}</td>
                  <td className="py-4 text-ink/80 text-right">{formatMoney(item.unitPrice)}</td>
                  <td className="py-4 text-ink font-medium text-right">{formatMoney(item.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="p-8 bg-paper/30 flex justify-end">
          <div className="w-64 space-y-3">
            <div className="flex justify-between text-sm text-ink/80">
              <span>Subtotal:</span>
              <span>{formatMoney(bill.totalAmount)}</span>
            </div>
            {bill.discount > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount:</span>
                <span>-{formatMoney(bill.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-medium text-ink pt-3 border-t border-line">
              <span>Net Total:</span>
              <span>{formatMoney(bill.netAmount)}</span>
            </div>
            
            <div className="flex justify-between text-sm text-ink/60 pt-3">
              <span>Amount Paid:</span>
              <span>{formatMoney(previouslyPaid)}</span>
            </div>
            {balance > 0 && (
              <div className="flex justify-between text-base font-medium text-red-600 pt-1">
                <span>Balance Due:</span>
                <span>{formatMoney(balance)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payments Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="font-display text-lg mb-4">Payment History</h2>
          {bill.payments.length === 0 ? (
            <p className="text-sm text-ink/50 bg-white p-4 rounded-lg border border-line shadow-sm">No payments recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {bill.payments.map((p: any) => (
                <div key={p.id} className="bg-white p-4 rounded-lg border border-line shadow-sm text-sm">
                  <div className="flex justify-between font-medium text-ink mb-1">
                    <span>{formatMoney(p.amount)}</span>
                    <span className="text-green-600">{p.method}</span>
                  </div>
                  <div className="flex justify-between text-ink/60 text-xs">
                    <span>{new Date(p.createdAt).toLocaleString()}</span>
                    {p.transactionId && <span>Ref: {p.transactionId}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          {balance > 0 && !showPaymentForm && (
            <button 
              onClick={() => { setPayAmount((balance / 100).toString()); setShowPaymentForm(true); }}
              className="w-full py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary-dark transition-colors shadow-sm"
            >
              Record Payment
            </button>
          )}

          {showPaymentForm && (
            <div className="bg-white p-6 rounded-xl border border-line shadow-sm">
              <h3 className="font-medium mb-4 text-ink">Record New Payment</h3>
              <form onSubmit={handleRecordPayment} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-ink/80 mb-1">Amount (₹)</label>
                  <input 
                    type="number" step="0.01" max={balance / 100} required
                    value={payAmount} onChange={e => setPayAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-line rounded-md focus:outline-primary"
                  />
                  <p className="text-xs text-ink/50 mt-1">Max: {formatMoney(balance)}</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-ink/80 mb-1">Method</label>
                  <select 
                    value={payMethod} onChange={e => setPayMethod(e.target.value)}
                    className="w-full px-3 py-2 border border-line rounded-md focus:outline-primary bg-white"
                  >
                    <option value="CASH">Cash</option>
                    <option value="CARD">Credit/Debit Card</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="INSURANCE">Insurance / TPA</option>
                  </select>
                </div>

                {payMethod !== 'CASH' && (
                  <div>
                    <label className="block text-sm font-medium text-ink/80 mb-1">Transaction Ref (Optional)</label>
                    <input 
                      type="text"
                      value={payRef} onChange={e => setPayRef(e.target.value)}
                      placeholder="e.g. UPI Ref Number"
                      className="w-full px-3 py-2 border border-line rounded-md focus:outline-primary"
                    />
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setShowPaymentForm(false)} className="flex-1 py-2 border border-line rounded-md text-sm font-medium hover:bg-paper">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="flex-1 py-2 bg-primary text-white rounded-md text-sm font-medium hover:bg-primary-dark disabled:opacity-50">
                    {submitting ? 'Saving...' : 'Save Payment'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InvoicePage() {
  return <Protected><InvoiceInner /></Protected>;
}
