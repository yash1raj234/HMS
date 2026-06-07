'use client';
import { useAuth } from '@/lib/auth-context';

export default function IpdDashboard() {
  const { profile } = useAuth();
  
  if (!profile) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">IPD Dashboard</h1>
          <p className="text-sm text-ink/60">Manage wards, beds, and admissions</p>
        </div>
      </div>
      
      <div className="rounded-xl border border-line bg-white p-8 text-center">
        <p className="text-ink/60">IPD Module UI is under construction (Phase 3).</p>
      </div>
    </div>
  );
}
