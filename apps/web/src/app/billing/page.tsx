'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiGet } from '@/lib/api';
import { Protected } from '@/components/Protected';

function BillingDashboardInner() {
  const { activeTenantId } = useAuth();
  const [stats, setStats] = useState({ revenueToday: 0, unpaidBillsCount: 0 });
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!activeTenantId) return;
    try {
      const [statsRes, billsRes] = await Promise.all([
        apiGet<any>('/billing/stats', activeTenantId),
        apiGet<any[]>('/billing/bills', activeTenantId),
      ]);
      setStats(statsRes);
      setBills(billsRes);
    } catch (err) {
      console.error('Failed to load billing data', err);
    } finally {
      setLoading(false);
    }
  }, [activeTenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatMoney = (minorUnits: number) => `₹${(minorUnits / 100).toFixed(2)}`;

  if (loading) return <div className="p-8 text-ink/60">Loading billing dashboard...</div>;

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-2xl text-ink">Billing & Payments</h1>
          <p className="text-ink/60 mt-1">Manage invoices, collect payments, and track revenue</p>
        </div>
        <div className="flex gap-2">
          <Link href="/billing/claims" className="px-4 py-2 bg-surface border border-line text-ink rounded-md font-medium text-sm hover:bg-paper transition-colors shadow-sm">
            Manage Claims
          </Link>
          <Link href="/billing/new" className="px-4 py-2 bg-primary text-white rounded-md font-medium text-sm hover:bg-primary-dark transition-colors shadow-sm">
            Create New Bill
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div className="bg-white rounded-xl border border-line p-6 shadow-sm">
          <p className="text-sm font-medium text-ink/60 uppercase tracking-wider mb-2">Today's Revenue</p>
          <p className="text-3xl font-display text-primary">{formatMoney(stats.revenueToday)}</p>
        </div>
        <div className="bg-white rounded-xl border border-line p-6 shadow-sm">
          <p className="text-sm font-medium text-ink/60 uppercase tracking-wider mb-2">Outstanding Bills</p>
          <p className="text-3xl font-display text-red-500">{stats.unpaidBillsCount}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-line shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-line bg-paper">
          <h2 className="font-medium text-ink">Recent Invoices</h2>
        </div>
        <div className="divide-y divide-line">
          {bills.length === 0 ? (
            <div className="p-8 text-center text-ink/50">No recent bills found.</div>
          ) : (
            bills.map(bill => (
              <div key={bill.id} className="p-4 sm:px-6 hover:bg-paper/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-mono text-sm text-ink/60">INV-{bill.billNumber.toString().padStart(5, '0')}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      bill.status === 'PAID' ? 'bg-green-100 text-green-700' :
                      bill.status === 'PARTIAL' ? 'bg-yellow-100 text-yellow-700' :
                      bill.status === 'CANCELLED' ? 'bg-gray-100 text-gray-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {bill.status}
                    </span>
                  </div>
                  <p className="font-medium text-ink">{bill.patient.fullName}</p>
                  <p className="text-sm text-ink/60">MRN: {bill.patient.mrn} • {new Date(bill.createdAt).toLocaleDateString()}</p>
                </div>
                
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="font-medium text-ink">{formatMoney(bill.netAmount)}</p>
                    {bill.status !== 'PAID' && bill.status !== 'CANCELLED' && (
                      <p className="text-xs text-red-500">Unpaid</p>
                    )}
                  </div>
                  <Link href={`/billing/${bill.id}`} className="px-4 py-2 border border-line rounded-md text-sm font-medium text-ink hover:border-ink/30 transition-colors">
                    View
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function BillingDashboardPage() {
  return <Protected><BillingDashboardInner /></Protected>;
}
