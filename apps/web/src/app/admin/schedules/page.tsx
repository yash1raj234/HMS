'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiDelete } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';

type Schedule = { id: string; dayOfWeek: number; startTime: string; endTime: string; slotMins: number };
type Provider = { id: string; type: string; user: { fullName: string; email: string }; department?: { name: string }; schedules: Schedule[] };

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function SchedulesInner() {
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';

  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);

  // Form State
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [slotMins, setSlotMins] = useState(15);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    loadProviders();
  }, [tenantId]);

  function loadProviders() {
    setLoading(true);
    apiGet<Provider[]>('/schedules/providers', tenantId).then(data => {
      setProviders(data);
      if (selectedProvider) {
        setSelectedProvider(data.find(p => p.id === selectedProvider.id) || null);
      }
      setLoading(false);
    }).catch(console.error);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProvider) return;
    setSaving(true);
    try {
      await apiPost(`/schedules/${selectedProvider.id}`, tenantId, { dayOfWeek, startTime, endTime, slotMins });
      loadProviders(); // Refresh
    } catch (e) {
      alert(String(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(day: number) {
    if (!selectedProvider) return;
    if (!confirm('Remove schedule for this day?')) return;
    try {
      await apiDelete(`/schedules/${selectedProvider.id}/${day}`, tenantId);
      loadProviders();
    } catch (e) {
      alert(String(e));
    }
  }

  if (loading && providers.length === 0) return <div className="text-sm text-ink/50">Loading...</div>;

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-3xl text-ink">Doctor Schedules</h1>
        <p className="text-sm text-ink/60 mt-1">Manage weekly availability and appointment slots.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Provider List */}
        <div className="col-span-1 border border-line bg-white rounded-2xl overflow-hidden">
          <div className="px-5 py-3 text-xs uppercase tracking-wide text-ink/50 bg-paper border-b border-line">Providers</div>
          <div className="divide-y divide-line">
            {providers.map(p => (
              <button
                key={p.id}
                onClick={() => setSelectedProvider(p)}
                className={`w-full text-left px-5 py-4 hover:bg-paper transition-colors ${selectedProvider?.id === p.id ? 'bg-primary/5' : ''}`}
              >
                <div className="font-medium text-ink">{p.user.fullName}</div>
                <div className="text-xs text-ink/50">{p.department?.name || p.type}</div>
              </button>
            ))}
            {providers.length === 0 && <div className="p-5 text-sm text-ink/50">No providers found.</div>}
          </div>
        </div>

        {/* Right Column: Schedule Management */}
        <div className="col-span-2 space-y-6">
          {!selectedProvider ? (
            <div className="p-10 border border-dashed border-line rounded-2xl text-center text-ink/50">
              Select a provider to manage their schedule.
            </div>
          ) : (
            <>
              {/* Current Schedule */}
              <div className="border border-line bg-white rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-line flex justify-between items-center">
                  <h2 className="font-medium text-ink">Weekly Schedule: {selectedProvider.user.fullName}</h2>
                </div>
                <div className="p-5">
                  {selectedProvider.schedules.length === 0 ? (
                    <div className="text-sm text-ink/50">No schedule set.</div>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="text-ink/50">
                          <th className="pb-2 font-medium">Day</th>
                          <th className="pb-2 font-medium">Hours</th>
                          <th className="pb-2 font-medium">Slot</th>
                          <th className="pb-2 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedProvider.schedules.sort((a,b) => a.dayOfWeek - b.dayOfWeek).map(s => (
                          <tr key={s.id} className="border-t border-line">
                            <td className="py-3 font-medium text-ink">{DAYS[s.dayOfWeek]}</td>
                            <td className="py-3 text-ink/70">{s.startTime} - {s.endTime}</td>
                            <td className="py-3 text-ink/70">{s.slotMins} mins</td>
                            <td className="py-3 text-right">
                              <button onClick={() => handleDelete(s.dayOfWeek)} className="text-red-500 hover:text-red-600 text-xs font-medium">Remove</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Add/Edit Schedule Form */}
              <div className="border border-line bg-white rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-line">
                  <h2 className="font-medium text-ink">Set Day Schedule</h2>
                </div>
                <form onSubmit={handleSave} className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-ink/60 mb-1">Day of Week</label>
                      <select value={dayOfWeek} onChange={e => setDayOfWeek(parseInt(e.target.value))} className="w-full border border-line rounded-lg px-3 py-2 text-sm">
                        {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink/60 mb-1">Slot Duration</label>
                      <select value={slotMins} onChange={e => setSlotMins(parseInt(e.target.value))} className="w-full border border-line rounded-lg px-3 py-2 text-sm">
                        <option value={10}>10 mins</option>
                        <option value={15}>15 mins</option>
                        <option value={20}>20 mins</option>
                        <option value={30}>30 mins</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-ink/60 mb-1">Start Time (HH:MM)</label>
                      <input type="time" required value={startTime} onChange={e => setStartTime(e.target.value)} className="w-full border border-line rounded-lg px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink/60 mb-1">End Time (HH:MM)</label>
                      <input type="time" required value={endTime} onChange={e => setEndTime(e.target.value)} className="w-full border border-line rounded-lg px-3 py-2 text-sm" />
                    </div>
                  </div>
                  <button type="submit" disabled={saving} className="w-full bg-primary text-white py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50">
                    {saving ? 'Saving...' : 'Save Schedule'}
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SchedulesPage() {
  return <Protected><SchedulesInner /></Protected>;
}
