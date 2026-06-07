'use client';
import { useAuth } from '@/lib/auth-context';

export default function InventoryDashboard() {
  const { profile } = useAuth();
  
  if (!profile) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Inventory & Pharmacy Stock</h1>
          <p className="text-sm text-ink/60">Manage items, batches, and stock levels</p>
        </div>
      </div>
      
      <div className="rounded-xl border border-line bg-white p-8 text-center">
        <p className="text-ink/60">Inventory Module UI is under construction (Phase 5).</p>
      </div>
    </div>
  );
}
