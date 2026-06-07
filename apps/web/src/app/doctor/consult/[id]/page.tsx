'use client';
import { useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Protected } from '@/components/Protected';
import { useParams, useRouter } from 'next/navigation';

type Identifier = { system: string; value: string };
type Vitals = {
  id: string; systolicBp?: number; diastolicBp?: number; pulse?: number;
  temperature?: number; spo2?: number; weightKg?: number; heightCm?: number;
  respiratoryRate?: number; notes?: string; recordedAt: string;
};
type Diagnosis = { id: string; icdCode?: string; description: string; type: string; notes?: string };
type PrescriptionItem = {
  id: string; drugName: string; dosage: string; frequency: string;
  duration: string; route?: string; instructions?: string; quantity?: number;
};
type Prescription = { id: string; status: string; notes?: string; items: PrescriptionItem[]; createdAt: string };
type Encounter = {
  id: string; status: string; tokenNumber?: number; chiefComplaint?: string;
  startedAt: string; endedAt?: string;
  patient: { id: string; fullName: string; mrn: string; sex?: string; phone?: string; dob?: string; identifiers: Identifier[] };
  provider?: { user: { fullName: string }; department?: { name: string } };
  vitals: Vitals[];
  diagnoses: Diagnosis[];
  prescriptions: Prescription[];
};

const blankVitals = { systolicBp: '', diastolicBp: '', pulse: '', temperature: '', spo2: '', weightKg: '', heightCm: '', respiratoryRate: '', notes: '' };
const blankDiag = { icdCode: '', description: '', type: 'PRIMARY', notes: '' };
const blankItem = { drugName: '', dosage: '', frequency: 'OD', duration: '', route: 'ORAL', instructions: '', quantity: '' };

function ConsultInner() {
  const params = useParams();
  const router = useRouter();
  const { profile } = useAuth();
  const tenantId = profile?.tenants[0]?.tenantId ?? '';
  const encounterId = params.id as string;

  const [enc, setEnc] = useState<Encounter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'vitals' | 'diagnosis' | 'prescription'>('vitals');

  // Vitals form
  const [vitals, setVitals] = useState(blankVitals);
  const [vBusy, setVBusy] = useState(false);
  // Diagnosis form
  const [diag, setDiag] = useState(blankDiag);
  const [dBusy, setDBusy] = useState(false);
  // Prescription form
  const [rxItems, setRxItems] = useState([{ ...blankItem }]);
  const [rxNotes, setRxNotes] = useState('');
  const [rxBusy, setRxBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiGet<Encounter>(`/encounters/${encounterId}/detail`, tenantId);
      setEnc(data); setError(null);
    } catch (e) { setError(String(e)); }
  }, [encounterId, tenantId]);

  useEffect(() => { load(); }, [load]);

  async function recordVitals() {
    setVBusy(true); setError(null);
    try {
      const body: Record<string, any> = {};
      if (vitals.systolicBp) body.systolicBp = Number(vitals.systolicBp);
      if (vitals.diastolicBp) body.diastolicBp = Number(vitals.diastolicBp);
      if (vitals.pulse) body.pulse = Number(vitals.pulse);
      if (vitals.temperature) body.temperature = Number(vitals.temperature);
      if (vitals.spo2) body.spo2 = Number(vitals.spo2);
      if (vitals.weightKg) body.weightKg = Number(vitals.weightKg);
      if (vitals.heightCm) body.heightCm = Number(vitals.heightCm);
      if (vitals.respiratoryRate) body.respiratoryRate = Number(vitals.respiratoryRate);
      if (vitals.notes) body.notes = vitals.notes;
      await apiPost(`/encounters/${encounterId}/vitals`, body, tenantId);
      setVitals(blankVitals); await load();
    } catch (e) { setError(String(e)); } finally { setVBusy(false); }
  }

  async function addDiagnosis() {
    if (!diag.description.trim()) return;
    setDBusy(true); setError(null);
    try {
      await apiPost(`/encounters/${encounterId}/diagnosis`, diag, tenantId);
      setDiag(blankDiag); await load();
    } catch (e) { setError(String(e)); } finally { setDBusy(false); }
  }

  async function createPrescription() {
    const validItems = rxItems.filter(i => i.drugName.trim() && i.dosage.trim() && i.duration.trim());
    if (!validItems.length) return;
    setRxBusy(true); setError(null);
    try {
      await apiPost(`/encounters/${encounterId}/prescriptions`, {
        notes: rxNotes || undefined,
        items: validItems.map(i => ({ ...i, quantity: i.quantity ? Number(i.quantity) : undefined })),
      }, tenantId);
      setRxItems([{ ...blankItem }]); setRxNotes(''); await load();
    } catch (e) { setError(String(e)); } finally { setRxBusy(false); }
  }

  async function completeConsult() {
    try {
      await apiPost(`/encounters/${encounterId}/complete`, {}, tenantId);
      router.push('/doctor');
    } catch (e) { setError(String(e)); }
  }

  function addRxItem() { setRxItems([...rxItems, { ...blankItem }]); }
  function removeRxItem(i: number) { setRxItems(rxItems.filter((_, idx) => idx !== i)); }
  function updateRxItem(i: number, field: string, val: string) {
    const next = [...rxItems]; (next[i] as any)[field] = val; setRxItems(next);
  }

  function printPrescription(rx: Prescription) {
    const w = window.open('', '_blank');
    if (!w || !enc) return;
    const html = `
      <html>
        <head>
          <title>Prescription</title>
          <style>
            body { font-family: system-ui, sans-serif; padding: 40px; color: #111; }
            h1 { margin-bottom: 5px; }
            .header { border-bottom: 2px solid #eee; padding-bottom: 20px; margin-bottom: 30px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { text-align: left; padding: 12px; border-bottom: 1px solid #eee; }
            th { font-size: 12px; text-transform: uppercase; color: #666; }
            .notes { margin-top: 30px; font-size: 14px; }
            @media print { @page { margin: 0; } body { padding: 2cm; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Prescription</h1>
            <p><strong>Patient:</strong> ${enc.patient.fullName} (MRN: ${enc.patient.mrn})</p>
            <p><strong>Date:</strong> ${new Date(rx.createdAt).toLocaleDateString()}</p>
            <p><strong>Doctor:</strong> ${enc.provider?.user.fullName || '—'}</p>
          </div>
          <table>
            <thead>
              <tr><th>Drug</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Route</th></tr>
            </thead>
            <tbody>
              ${rx.items.map(i => `
                <tr>
                  <td><strong>${i.drugName}</strong></td>
                  <td>${i.dosage}</td>
                  <td>${i.frequency}</td>
                  <td>${i.duration}</td>
                  <td>${i.route || '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${rx.notes ? `<div class="notes"><strong>Instructions:</strong> ${rx.notes}</div>` : ''}
          <script>window.print(); window.onafterprint = () => window.close();</script>
        </body>
      </html>
    `;
    w.document.write(html);
    w.document.close();
  }

  if (!enc) return <div className="text-sm text-ink/50">Loading consultation…</div>;

  const field = 'rounded-lg border border-line px-3 py-2 text-sm w-full';
  const isActive = enc.status === 'IN_PROGRESS';
  const isCompleted = enc.status === 'COMPLETED';

  return (
    <div className="space-y-6">
      {/* Patient header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <button onClick={() => router.push('/doctor')} className="text-xs text-primary-dark hover:underline mb-2 block">← Back to dashboard</button>
          <h1 className="font-display text-2xl text-ink flex items-center gap-3">
            {enc.patient.fullName}
            <span className={`text-xs px-2 py-0.5 rounded-full ${
              enc.status === 'IN_PROGRESS' ? 'bg-emerald-100 text-emerald-700' :
              enc.status === 'COMPLETED' ? 'bg-gray-100 text-gray-600' :
              'bg-amber-100 text-amber-700'
            }`}>{enc.status}</span>
          </h1>
          <p className="text-sm text-ink/60 mt-1">
            {enc.patient.mrn} · {enc.patient.sex ?? '—'} · Token #{enc.tokenNumber ?? '—'}
            {enc.chiefComplaint && <> · <span className="text-ink/80">{enc.chiefComplaint}</span></>}
          </p>
        </div>
        {isActive && (
          <button onClick={completeConsult}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium px-5 py-2.5 transition-colors">
            ✓ Complete Consultation
          </button>
        )}
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-line">
        {(['vitals', 'diagnosis', 'prescription'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t ? 'border-primary text-primary-dark' : 'border-transparent text-ink/50 hover:text-ink'
            }`}>
            {t === 'vitals' ? `Vitals (${enc.vitals.length})` :
             t === 'diagnosis' ? `Diagnosis (${enc.diagnoses.length})` :
             `Prescription (${enc.prescriptions.length})`}
          </button>
        ))}
      </div>

      {/* ── VITALS TAB ── */}
      {tab === 'vitals' && (
        <div className="space-y-4">
          {isActive && (
            <div className="rounded-2xl border border-line bg-white p-5">
              <h3 className="font-medium text-ink mb-4">Record Vitals</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div><label className="text-xs text-ink/50 mb-1 block">Systolic BP (mmHg)</label><input className={field} type="number" value={vitals.systolicBp} onChange={e => setVitals({...vitals, systolicBp: e.target.value})} /></div>
                <div><label className="text-xs text-ink/50 mb-1 block">Diastolic BP (mmHg)</label><input className={field} type="number" value={vitals.diastolicBp} onChange={e => setVitals({...vitals, diastolicBp: e.target.value})} /></div>
                <div><label className="text-xs text-ink/50 mb-1 block">Pulse (bpm)</label><input className={field} type="number" value={vitals.pulse} onChange={e => setVitals({...vitals, pulse: e.target.value})} /></div>
                <div><label className="text-xs text-ink/50 mb-1 block">Temperature (°C)</label><input className={field} type="number" step="0.1" value={vitals.temperature} onChange={e => setVitals({...vitals, temperature: e.target.value})} /></div>
                <div><label className="text-xs text-ink/50 mb-1 block">SpO₂ (%)</label><input className={field} type="number" value={vitals.spo2} onChange={e => setVitals({...vitals, spo2: e.target.value})} /></div>
                <div><label className="text-xs text-ink/50 mb-1 block">Weight (kg)</label><input className={field} type="number" step="0.1" value={vitals.weightKg} onChange={e => setVitals({...vitals, weightKg: e.target.value})} /></div>
                <div><label className="text-xs text-ink/50 mb-1 block">Height (cm)</label><input className={field} type="number" value={vitals.heightCm} onChange={e => setVitals({...vitals, heightCm: e.target.value})} /></div>
                <div><label className="text-xs text-ink/50 mb-1 block">Resp. Rate</label><input className={field} type="number" value={vitals.respiratoryRate} onChange={e => setVitals({...vitals, respiratoryRate: e.target.value})} /></div>
              </div>
              <div className="mt-3"><label className="text-xs text-ink/50 mb-1 block">Notes</label><input className={field} value={vitals.notes} onChange={e => setVitals({...vitals, notes: e.target.value})} placeholder="Clinical notes…" /></div>
              <button onClick={recordVitals} disabled={vBusy} className="mt-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 disabled:opacity-50">
                {vBusy ? 'Saving…' : 'Save Vitals'}
              </button>
            </div>
          )}
          {/* Recorded vitals */}
          {enc.vitals.length > 0 && (
            <div className="rounded-2xl border border-line bg-white overflow-hidden">
              <div className="px-5 py-3 text-xs uppercase tracking-wide text-ink/50 bg-paper">Recorded Vitals</div>
              {enc.vitals.map(v => (
                <div key={v.id} className="border-t border-line px-5 py-3">
                  <div className="flex flex-wrap gap-4 text-sm">
                    {v.systolicBp && <span><b className="text-ink/50">BP:</b> {v.systolicBp}/{v.diastolicBp} mmHg</span>}
                    {v.pulse && <span><b className="text-ink/50">Pulse:</b> {v.pulse} bpm</span>}
                    {v.temperature && <span><b className="text-ink/50">Temp:</b> {v.temperature}°C</span>}
                    {v.spo2 && <span><b className="text-ink/50">SpO₂:</b> {v.spo2}%</span>}
                    {v.weightKg && <span><b className="text-ink/50">Weight:</b> {v.weightKg} kg</span>}
                    {v.heightCm && <span><b className="text-ink/50">Height:</b> {v.heightCm} cm</span>}
                    {v.respiratoryRate && <span><b className="text-ink/50">RR:</b> {v.respiratoryRate}/min</span>}
                  </div>
                  {v.notes && <div className="text-xs text-ink/50 mt-1">{v.notes}</div>}
                  <div className="text-xs text-ink/30 mt-1">{new Date(v.recordedAt).toLocaleTimeString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── DIAGNOSIS TAB ── */}
      {tab === 'diagnosis' && (
        <div className="space-y-4">
          {isActive && (
            <div className="rounded-2xl border border-line bg-white p-5">
              <h3 className="font-medium text-ink mb-4">Add Diagnosis</h3>
              <div className="grid sm:grid-cols-3 gap-3">
                <input className={field} placeholder="ICD-10 code (optional)" value={diag.icdCode} onChange={e => setDiag({...diag, icdCode: e.target.value})} />
                <input className={`${field} sm:col-span-2`} placeholder="Diagnosis description *" value={diag.description} onChange={e => setDiag({...diag, description: e.target.value})} />
              </div>
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <select className={field} value={diag.type} onChange={e => setDiag({...diag, type: e.target.value})}>
                  <option value="PRIMARY">Primary</option><option value="SECONDARY">Secondary</option><option value="DIFFERENTIAL">Differential</option>
                </select>
                <input className={field} placeholder="Notes (optional)" value={diag.notes} onChange={e => setDiag({...diag, notes: e.target.value})} />
              </div>
              <button onClick={addDiagnosis} disabled={dBusy || !diag.description.trim()} className="mt-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 disabled:opacity-50">
                {dBusy ? 'Adding…' : 'Add Diagnosis'}
              </button>
            </div>
          )}
          {enc.diagnoses.length > 0 && (
            <div className="rounded-2xl border border-line bg-white overflow-hidden">
              <div className="px-5 py-3 text-xs uppercase tracking-wide text-ink/50 bg-paper">Diagnoses</div>
              {enc.diagnoses.map(d => (
                <div key={d.id} className="border-t border-line px-5 py-3 flex items-start gap-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full mt-0.5 ${d.type === 'PRIMARY' ? 'bg-primary/10 text-primary-dark' : d.type === 'SECONDARY' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>{d.type}</span>
                  <div>
                    <div className="text-sm font-medium text-ink">{d.description}</div>
                    {d.icdCode && <div className="text-xs text-ink/50">ICD-10: {d.icdCode}</div>}
                    {d.notes && <div className="text-xs text-ink/40 mt-0.5">{d.notes}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── PRESCRIPTION TAB ── */}
      {tab === 'prescription' && (
        <div className="space-y-4">
          {isActive && (
            <div className="rounded-2xl border border-line bg-white p-5">
              <h3 className="font-medium text-ink mb-4">Write Prescription</h3>
              {rxItems.map((item, i) => (
                <div key={i} className="grid grid-cols-6 gap-2 mb-2 items-end">
                  <div className="col-span-2"><label className="text-xs text-ink/50 mb-1 block">{i === 0 ? 'Drug' : ''}</label><input className={field} placeholder="Drug name + strength" value={item.drugName} onChange={e => updateRxItem(i, 'drugName', e.target.value)} /></div>
                  <div><label className="text-xs text-ink/50 mb-1 block">{i === 0 ? 'Dosage' : ''}</label><input className={field} placeholder="1 tab" value={item.dosage} onChange={e => updateRxItem(i, 'dosage', e.target.value)} /></div>
                  <div><label className="text-xs text-ink/50 mb-1 block">{i === 0 ? 'Freq' : ''}</label>
                    <select className={field} value={item.frequency} onChange={e => updateRxItem(i, 'frequency', e.target.value)}>
                      <option>OD</option><option>BD</option><option>TDS</option><option>QDS</option><option>SOS</option><option>HS</option><option>STAT</option>
                    </select>
                  </div>
                  <div><label className="text-xs text-ink/50 mb-1 block">{i === 0 ? 'Duration' : ''}</label><input className={field} placeholder="5 days" value={item.duration} onChange={e => updateRxItem(i, 'duration', e.target.value)} /></div>
                  <div className="flex items-end gap-1">
                    <div className="flex-1"><label className="text-xs text-ink/50 mb-1 block">{i === 0 ? 'Route' : ''}</label>
                      <select className={field} value={item.route} onChange={e => updateRxItem(i, 'route', e.target.value)}>
                        <option>ORAL</option><option>IV</option><option>IM</option><option>TOPICAL</option><option>SUBLINGUAL</option><option>INHALED</option>
                      </select>
                    </div>
                    {rxItems.length > 1 && <button onClick={() => removeRxItem(i)} className="rounded-lg border border-line px-2 py-2 text-xs text-red-500 hover:bg-red-50">✕</button>}
                  </div>
                </div>
              ))}
              <button onClick={addRxItem} className="text-xs text-primary-dark hover:underline mt-1">+ Add another drug</button>
              <div className="mt-3"><label className="text-xs text-ink/50 mb-1 block">General instructions</label><input className={field} placeholder="Take after food, review in 7 days…" value={rxNotes} onChange={e => setRxNotes(e.target.value)} /></div>
              <button onClick={createPrescription} disabled={rxBusy} className="mt-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-medium px-4 py-2 disabled:opacity-50">
                {rxBusy ? 'Creating…' : 'Create Prescription'}
              </button>
            </div>
          )}
          {enc.prescriptions.length > 0 && enc.prescriptions.map(rx => (
            <div key={rx.id} className="rounded-2xl border border-line bg-white overflow-hidden">
              <div className="px-5 py-3 bg-paper flex items-center justify-between">
                <div>
                  <span className="text-xs uppercase tracking-wide text-ink/50 mr-3">Rx · {new Date(rx.createdAt).toLocaleTimeString()}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${rx.status === 'FINALIZED' ? 'bg-emerald-100 text-emerald-700' : rx.status === 'DISPENSED' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>{rx.status}</span>
                </div>
                <button onClick={() => printPrescription(rx)} className="text-xs font-medium text-primary hover:underline">🖨️ Print PDF</button>
              </div>
              <table className="w-full text-sm">
                <thead className="text-xs text-ink/50"><tr>
                  <th className="text-left px-5 py-2 font-medium">Drug</th>
                  <th className="text-left px-5 py-2 font-medium">Dosage</th>
                  <th className="text-left px-5 py-2 font-medium">Frequency</th>
                  <th className="text-left px-5 py-2 font-medium">Duration</th>
                  <th className="text-left px-5 py-2 font-medium">Route</th>
                </tr></thead>
                <tbody>
                  {rx.items.map(item => (
                    <tr key={item.id} className="border-t border-line">
                      <td className="px-5 py-2 font-medium text-ink">{item.drugName}</td>
                      <td className="px-5 py-2 text-ink/70">{item.dosage}</td>
                      <td className="px-5 py-2 text-ink/70">{item.frequency}</td>
                      <td className="px-5 py-2 text-ink/70">{item.duration}</td>
                      <td className="px-5 py-2 text-ink/70">{item.route || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rx.notes && <div className="px-5 py-2 border-t border-line text-xs text-ink/50">📝 {rx.notes}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ConsultPage() {
  return <Protected><ConsultInner /></Protected>;
}
