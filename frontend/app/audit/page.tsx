'use client';

import { useEffect, useState } from 'react';
import AppShell, { PageHeader } from '@/components/AppShell';
import { IShield, IClipboard, ICheck } from '@/components/Icons';
import { dateTimeFmt, num } from '@/lib/format';
import { getSession } from '@/lib/session';

interface AuditLog {
  id: number; user_name: string; user_role: string; action: string;
  entity: string; entity_id: number | null; details: string; created_at: string;
}

interface Item {
  id: number; code: string; name: string; unit: string; current_stock: number;
}

export default function AuditPage() {
  const [tab, setTab] = useState<'cycle' | 'log'>('cycle');
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [countedQty, setCountedQty] = useState('');
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState<{ variance: number } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/audit').then(r => r.json()),
      fetch('/api/lookups').then(r => r.json()),
    ]).then(([a, l]) => {
      setLogs(a.logs || []);
      setItems(l.items || []);
      setLoading(false);
    });
  }, []);

  const submitCount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setSaving(true);
    const session = getSession();
    const res = await fetch('/api/cycle-count', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        item_id: selectedItem.id,
        counted_qty: parseFloat(countedQty),
        notes,
        user_id: session?.id,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setResult({ variance: data.variance });
      setSelectedItem(null);
      setCountedQty('');
      setNotes('');
      fetch('/api/audit').then(r => r.json()).then(d => setLogs(d.logs || []));
      fetch('/api/lookups').then(r => r.json()).then(d => setItems(d.items || []));
      setTimeout(() => setResult(null), 5000);
    } else {
      alert(data.error || 'Failed');
    }
    setSaving(false);
  };

  return (
    <AppShell>
      <PageHeader
        title="Audit & Cycle Counting"
        subtitle="Verify physical stock against system records and review system audit trail."
      />

      <div className="flex gap-1 mb-5 p-1 bg-white rounded-xl border border-[var(--border)] w-fit">
        <button onClick={() => setTab('cycle')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'cycle' ? 'bg-[var(--primary)] text-white' : 'hover:bg-[var(--primary-lighter)]'}`}>
          Cycle Count
        </button>
        <button onClick={() => setTab('log')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'log' ? 'bg-[var(--primary)] text-white' : 'hover:bg-[var(--primary-lighter)]'}`}>
          Audit Log
        </button>
      </div>

      {tab === 'cycle' ? (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="card">
            <div className="flex items-center gap-3 mb-5 pb-5 border-b border-[var(--border)]">
              <div className="w-11 h-11 rounded-full bg-[var(--primary-light)] text-[var(--primary-dark)] flex items-center justify-center">
                <IClipboard size={22} />
              </div>
              <div>
                <h3 className="font-semibold">Record Physical Count</h3>
                <p className="text-xs text-[var(--muted)]">Compare against system records and adjust</p>
              </div>
            </div>

            <form onSubmit={submitCount} className="space-y-4">
              <div>
                <label className="label">Item to count *</label>
                <select required value={selectedItem?.id || ''} onChange={(e) => {
                  const i = items.find(x => x.id.toString() === e.target.value);
                  setSelectedItem(i || null);
                }} className="input">
                  <option value="">— Select item —</option>
                  {items.map(i => <option key={i.id} value={i.id}>{i.code} — {i.name} (System: {num(i.current_stock)} {i.unit})</option>)}
                </select>
              </div>

              {selectedItem && (
                <>
                  <div className="rounded-lg bg-[var(--primary-lighter)] p-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--muted)]">System stock</span>
                      <span className="font-semibold font-mono">{num(selectedItem.current_stock)} {selectedItem.unit}</span>
                    </div>
                  </div>

                  <div>
                    <label className="label">Physical count *</label>
                    <input required type="number" step="0.01" min="0" value={countedQty} onChange={(e) => setCountedQty(e.target.value)} className="input font-mono" placeholder="0.00" />
                  </div>

                  {countedQty && (
                    <div className={`rounded-lg p-3 text-sm ${
                      parseFloat(countedQty) === Number(selectedItem.current_stock) ? 'bg-[var(--primary-light)] text-[var(--primary-dark)]' :
                      Math.abs(parseFloat(countedQty) - Number(selectedItem.current_stock)) <= Number(selectedItem.current_stock) * 0.05 ? 'bg-amber-50 text-amber-800' :
                      'bg-red-50 text-red-800'
                    }`}>
                      <div className="font-semibold">
                        Variance: {parseFloat(countedQty) - Number(selectedItem.current_stock) > 0 ? '+' : ''}
                        {(parseFloat(countedQty) - Number(selectedItem.current_stock)).toFixed(2)} {selectedItem.unit}
                      </div>
                      {parseFloat(countedQty) !== Number(selectedItem.current_stock) && (
                        <div className="text-xs mt-1">System will be adjusted to match physical count.</div>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="label">Notes</label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="input" rows={2} placeholder="Reason for variance, location notes..." />
                  </div>

                  <button type="submit" disabled={saving} className="btn btn-primary w-full justify-center">
                    {saving ? 'Submitting...' : 'Submit Count'}
                  </button>
                </>
              )}

              {result && (
                <div className="rounded-lg bg-[var(--primary-light)] border border-[var(--primary)]/30 text-[var(--primary-dark)] text-sm p-3 flex items-center gap-2">
                  <ICheck size={16} /> Count submitted. Variance: {result.variance > 0 ? '+' : ''}{result.variance}
                </div>
              )}
            </form>
          </div>

          <div className="card">
            <h3 className="font-semibold mb-3">Cycle Counting — Best Practice</h3>
            <div className="space-y-3 text-sm text-[var(--muted)]">
              <p>Regular cycle counting maintains inventory accuracy without the disruption of full physical inventories. Recommended cadence:</p>
              <div className="space-y-2 pl-4">
                <div><strong className="text-[var(--foreground)]">Class A items:</strong> Weekly (high-value, tight control)</div>
                <div><strong className="text-[var(--foreground)]">Class B items:</strong> Monthly (moderate control)</div>
                <div><strong className="text-[var(--foreground)]">Class C items:</strong> Quarterly (minimal control)</div>
              </div>
              <p className="pt-3 border-t border-[var(--border)] text-xs italic">When variance exceeds 5%, investigate before adjusting — possible causes include unrecorded issuances, theft, damage, or measurement errors.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="card !p-0 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-[var(--muted)]">Loading...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <tr key={log.id}>
                      <td className="text-xs text-[var(--muted)] whitespace-nowrap">{dateTimeFmt(log.created_at)}</td>
                      <td>
                        <div className="font-medium text-sm">{log.user_name || 'System'}</div>
                        <div className="text-xs text-[var(--muted)] capitalize">{log.user_role}</div>
                      </td>
                      <td>
                        <span className={`badge ${
                          log.action.startsWith('create') ? 'badge-green' :
                          log.action.startsWith('update') ? 'badge-blue' :
                          log.action.startsWith('delete') ? 'badge-red' :
                          log.action === 'login' ? 'badge-gray' : 'badge-amber'
                        }`}>{log.action.replace(/_/g, ' ')}</span>
                      </td>
                      <td><span className="text-xs font-mono text-[var(--muted)]">{log.entity}{log.entity_id ? `#${log.entity_id}` : ''}</span></td>
                      <td className="text-sm">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
