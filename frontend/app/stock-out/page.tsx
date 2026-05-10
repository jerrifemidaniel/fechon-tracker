'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AppShell, { PageHeader } from '@/components/AppShell';
import { IArrowUp, ICheck, IAlert } from '@/components/Icons';
import { getSession } from '@/lib/session';
import { ngn, num, relativeTime } from '@/lib/format';

interface Item { id: number; code: string; name: string; unit: string; current_stock: number; unit_cost: number; }
interface Project { id: number; code: string; name: string; status: string; }
interface Tx { id: number; created_at: string; item_code: string; item_name: string; quantity: number; unit: string; project_code: string; project_name: string; reference: string; user_name: string; }

function StockOutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedItem = searchParams.get('item');

  const [items, setItems] = useState<Item[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [recent, setRecent] = useState<Tx[]>([]);
  const [form, setForm] = useState({
    item_id: preselectedItem || '',
    quantity: '',
    project_id: '',
    reference: '',
    notes: '',
  });
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    refresh();
  }, []);

  const refresh = () => {
    Promise.all([
      fetch('/api/lookups').then(r => r.json()),
      fetch('/api/transactions?type=stock_out&limit=12').then(r => r.json()),
    ]).then(([lookups, tx]) => {
      setItems(lookups.items || []);
      setProjects((lookups.projects || []).filter((p: Project) => p.status === 'active'));
      setRecent(tx.transactions || []);
    });
  };

  const selectedItem = items.find(i => i.id.toString() === form.item_id);
  const insufficientStock = selectedItem && form.quantity && parseFloat(form.quantity) > Number(selectedItem.current_stock);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const session = getSession();
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item_id: parseInt(form.item_id),
          type: 'stock_out',
          quantity: parseFloat(form.quantity),
          project_id: parseInt(form.project_id),
          reference: form.reference || null,
          notes: form.notes || null,
          user_id: session?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');

      setSuccess(`Stock issued successfully. ${selectedItem?.name} dispatched to project.`);
      setForm({ item_id: '', quantity: '', project_id: '', reference: '', notes: '' });
      refresh();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Issue Stock"
        subtitle="Dispatch materials and equipment to active projects and job sites."
      />

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-center gap-3 mb-5 pb-5 border-b border-[var(--border)]">
              <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                <IArrowUp size={22} />
              </div>
              <div>
                <h3 className="font-semibold">New Stock-Out Entry</h3>
                <p className="text-xs text-[var(--muted)]">Stock Issuance Note (SIN)</p>
              </div>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="label">Item <span className="text-red-500">*</span></label>
                <select required value={form.item_id} onChange={(e) => setForm({...form, item_id: e.target.value})} className="input">
                  <option value="">— Select item —</option>
                  {items.map(i => (
                    <option key={i.id} value={i.id} disabled={Number(i.current_stock) <= 0}>
                      {i.code} — {i.name} (Available: {num(i.current_stock)} {i.unit})
                    </option>
                  ))}
                </select>
                {selectedItem && (
                  <p className="text-xs text-[var(--muted)] mt-1.5 flex items-center gap-2">
                    <span>Available:</span>
                    <span className="font-semibold text-[var(--foreground)]">{num(selectedItem.current_stock)} {selectedItem.unit}</span>
                    <span>at {ngn(selectedItem.unit_cost)} per {selectedItem.unit}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Quantity to Issue <span className="text-red-500">*</span></label>
                  <input
                    type="number" required step="0.01" min="0.01"
                    max={selectedItem?.current_stock}
                    value={form.quantity}
                    onChange={(e) => setForm({...form, quantity: e.target.value})}
                    className="input font-mono"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="label">SIN Reference</label>
                  <input
                    type="text"
                    value={form.reference}
                    onChange={(e) => setForm({...form, reference: e.target.value})}
                    className="input"
                    placeholder="Auto-generated if blank"
                  />
                </div>
              </div>

              <div>
                <label className="label">Issue to Project <span className="text-red-500">*</span></label>
                <select required value={form.project_id} onChange={(e) => setForm({...form, project_id: e.target.value})} className="input">
                  <option value="">— Select project —</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
                </select>
              </div>

              <div>
                <label className="label">Notes / Purpose</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({...form, notes: e.target.value})}
                  className="input"
                  rows={2}
                  placeholder="Reason for issuance, recipient name, work order..."
                />
              </div>

              {selectedItem && form.quantity && parseFloat(form.quantity) > 0 && (
                <div className={`rounded-lg p-3 border ${insufficientStock ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'}`}>
                  {insufficientStock ? (
                    <div className="flex items-start gap-2 text-red-800 text-sm">
                      <IAlert size={16} className="shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold">Insufficient stock</div>
                        <div className="text-xs mt-0.5">Only {num(selectedItem.current_stock)} {selectedItem.unit} available. Reduce quantity or request a transfer first.</div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-sm">
                        <span>Stock after issuance:</span>
                        <span className="font-bold">{num(Number(selectedItem.current_stock) - parseFloat(form.quantity))} {selectedItem.unit}</span>
                      </div>
                      <div className="flex justify-between text-sm mt-1.5">
                        <span>Materials value:</span>
                        <span className="font-bold">{ngn(parseFloat(form.quantity) * Number(selectedItem.unit_cost))}</span>
                      </div>
                    </>
                  )}
                </div>
              )}

              {error && <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm p-3">{error}</div>}
              {success && (
                <div className="rounded-lg bg-[var(--primary-light)] border border-[var(--primary)]/30 text-[var(--primary-dark)] text-sm p-3 flex items-center gap-2">
                  <ICheck size={16} /> {success}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border)]">
                <Link href="/inventory" className="btn btn-secondary">Cancel</Link>
                <button type="submit" disabled={saving || !!insufficientStock} className="btn btn-primary">
                  {saving ? 'Issuing...' : 'Issue Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div>
          <div className="card">
            <h3 className="font-semibold mb-3">Recent Issuances</h3>
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {recent.map((tx) => (
                <div key={tx.id} className="p-2.5 rounded-lg border border-[var(--border)] text-sm">
                  <div className="flex justify-between items-baseline gap-2">
                    <span className="font-mono text-xs text-[var(--muted)]">{tx.reference}</span>
                    <span className="text-xs text-[var(--muted)]">{relativeTime(tx.created_at)}</span>
                  </div>
                  <div className="font-medium mt-1 truncate">{tx.item_name}</div>
                  <div className="text-xs text-[var(--muted)] mt-0.5">
                    −{num(tx.quantity)} {tx.unit} &middot; <span className="font-mono">{tx.project_code}</span>
                  </div>
                  <div className="text-[11px] text-[var(--muted)] mt-0.5">by {tx.user_name}</div>
                </div>
              ))}
              {recent.length === 0 && <div className="py-4 text-center text-[var(--muted)] text-sm">No recent issuances</div>}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function StockOutPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-[var(--muted)]">Loading...</div>}>
      <StockOutContent />
    </Suspense>
  );
}
