'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AppShell, { PageHeader } from '@/components/AppShell';
import { IArrowDown, ICheck } from '@/components/Icons';
import { getSession } from '@/lib/session';
import { ngn, num, relativeTime } from '@/lib/format';

interface Item { id: number; code: string; name: string; unit: string; current_stock: number; unit_cost: number; }
interface Supplier { id: number; name: string; }
interface Tx { id: number; created_at: string; item_code: string; item_name: string; quantity: number; unit: string; supplier_name: string; reference: string; user_name: string; }

function StockInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedItem = searchParams.get('item');

  const [items, setItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [recent, setRecent] = useState<Tx[]>([]);
  const [form, setForm] = useState({
    item_id: preselectedItem || '',
    quantity: '',
    unit_cost: '',
    supplier_id: '',
    reference: '',
    notes: '',
  });
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/lookups').then(r => r.json()),
      fetch('/api/transactions?type=stock_in&limit=12').then(r => r.json()),
    ]).then(([lookups, tx]) => {
      setItems(lookups.items || []);
      setSuppliers(lookups.suppliers || []);
      setRecent(tx.transactions || []);
    });
  }, []);

  useEffect(() => {
    if (form.item_id) {
      const it = items.find(i => i.id.toString() === form.item_id);
      if (it && !form.unit_cost) setForm(f => ({ ...f, unit_cost: String(it.unit_cost) }));
    }
  }, [form.item_id, items]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedItem = items.find(i => i.id.toString() === form.item_id);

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
          type: 'stock_in',
          quantity: parseFloat(form.quantity),
          unit_cost: form.unit_cost ? parseFloat(form.unit_cost) : null,
          supplier_id: form.supplier_id ? parseInt(form.supplier_id) : null,
          reference: form.reference || null,
          notes: form.notes || null,
          user_id: session?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');

      setSuccess(`Stock received successfully. New stock level updated.`);
      setForm({ item_id: '', quantity: '', unit_cost: '', supplier_id: '', reference: '', notes: '' });

      // Reload lookups + recent
      const [lookups, tx] = await Promise.all([
        fetch('/api/lookups').then(r => r.json()),
        fetch('/api/transactions?type=stock_in&limit=12').then(r => r.json()),
      ]);
      setItems(lookups.items || []);
      setRecent(tx.transactions || []);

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
        title="Receive Stock"
        subtitle="Record materials and equipment received from suppliers."
      />

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-center gap-3 mb-5 pb-5 border-b border-[var(--border)]">
              <div className="w-11 h-11 rounded-full bg-[var(--primary-light)] text-[var(--primary-dark)] flex items-center justify-center">
                <IArrowDown size={22} />
              </div>
              <div>
                <h3 className="font-semibold">New Stock-In Entry</h3>
                <p className="text-xs text-[var(--muted)]">Goods Received Note (GRN)</p>
              </div>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="label">Item <span className="text-red-500">*</span></label>
                <select required value={form.item_id} onChange={(e) => setForm({...form, item_id: e.target.value, unit_cost: ''})} className="input">
                  <option value="">— Select item —</option>
                  {items.map(i => (
                    <option key={i.id} value={i.id}>{i.code} — {i.name} (current: {num(i.current_stock)} {i.unit})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Quantity Received <span className="text-red-500">*</span></label>
                  <input
                    type="number" required step="0.01" min="0.01"
                    value={form.quantity}
                    onChange={(e) => setForm({...form, quantity: e.target.value})}
                    className="input font-mono"
                    placeholder="0.00"
                  />
                  {selectedItem && <p className="text-xs text-[var(--muted)] mt-1">Unit: {selectedItem.unit}</p>}
                </div>
                <div>
                  <label className="label">Unit Cost (₦)</label>
                  <input
                    type="number" step="0.01" min="0"
                    value={form.unit_cost}
                    onChange={(e) => setForm({...form, unit_cost: e.target.value})}
                    className="input font-mono"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div>
                <label className="label">Supplier</label>
                <select value={form.supplier_id} onChange={(e) => setForm({...form, supplier_id: e.target.value})} className="input">
                  <option value="">— Select supplier —</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div>
                <label className="label">GRN / Invoice Reference</label>
                <input
                  type="text"
                  value={form.reference}
                  onChange={(e) => setForm({...form, reference: e.target.value})}
                  className="input"
                  placeholder="e.g. GRN-2026001 (auto-generated if blank)"
                />
              </div>

              <div>
                <label className="label">Notes</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({...form, notes: e.target.value})}
                  className="input"
                  rows={2}
                  placeholder="Condition, batch number, delivery details..."
                />
              </div>

              {selectedItem && form.quantity && (
                <div className="rounded-lg bg-[var(--primary-lighter)] border border-[var(--primary)]/30 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span>New stock level will be:</span>
                    <span className="font-bold text-[var(--primary-dark)]">
                      {num(Number(selectedItem.current_stock) + parseFloat(form.quantity || '0'))} {selectedItem.unit}
                    </span>
                  </div>
                  {form.unit_cost && (
                    <div className="flex items-center justify-between text-sm mt-1.5">
                      <span>Total cost:</span>
                      <span className="font-bold">{ngn(parseFloat(form.quantity || '0') * parseFloat(form.unit_cost))}</span>
                    </div>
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
                <button type="submit" disabled={saving} className="btn btn-primary">
                  {saving ? 'Recording...' : 'Record Stock-In'}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div>
          <div className="card">
            <h3 className="font-semibold mb-3">Recent Receipts</h3>
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {recent.map((tx) => (
                <div key={tx.id} className="p-2.5 rounded-lg border border-[var(--border)] text-sm">
                  <div className="flex justify-between items-baseline gap-2">
                    <span className="font-mono text-xs text-[var(--muted)]">{tx.reference}</span>
                    <span className="text-xs text-[var(--muted)]">{relativeTime(tx.created_at)}</span>
                  </div>
                  <div className="font-medium mt-1 truncate">{tx.item_name}</div>
                  <div className="text-xs text-[var(--muted)] mt-0.5">
                    +{num(tx.quantity)} {tx.unit} &middot; {tx.supplier_name || 'No supplier'}
                  </div>
                  <div className="text-[11px] text-[var(--muted)] mt-0.5">by {tx.user_name}</div>
                </div>
              ))}
              {recent.length === 0 && <div className="py-4 text-center text-[var(--muted)] text-sm">No recent receipts</div>}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function StockInPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-[var(--muted)]">Loading...</div>}>
      <StockInContent />
    </Suspense>
  );
}
