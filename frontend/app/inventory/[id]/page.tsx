'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppShell, { PageHeader, StockBadge } from '@/components/AppShell';
import { IEdit, ITrash, IArrowDown, IArrowUp } from '@/components/Icons';
import { ngn, num, dateTimeFmt, relativeTime } from '@/lib/format';
import { getSession } from '@/lib/session';

interface ItemDetail {
  id: number;
  code: string;
  name: string;
  description: string;
  category_name: string | null;
  supplier_name: string | null;
  contact_person: string | null;
  supplier_phone: string | null;
  supplier_email: string | null;
  supplier_id: number | null;
  unit: string;
  unit_cost: number;
  current_stock: number;
  reorder_point: number;
  reorder_qty: number;
  location: string;
  abc_class: string;
  created_at: string;
  updated_at: string;
}

interface Transaction {
  id: number;
  type: string;
  quantity: number;
  reference: string;
  notes: string;
  created_at: string;
  project_code: string | null;
  project_name: string | null;
  user_name: string;
  supplier_name: string | null;
}

export default function ItemDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const s = getSession();
    setCanEdit(s ? ['admin', 'manager', 'storekeeper'].includes(s.role) : false);
    load();
  }, [id]);

  const load = () => {
    fetch(`/api/items/${id}`).then(r => r.json()).then(d => {
      setItem(d.item);
      setTransactions(d.transactions || []);
      setLoading(false);
    });
  };

  const handleDelete = async () => {
    if (!confirm(`Delete ${item?.code} — ${item?.name}? This cannot be undone.`)) return;
    const session = getSession();
    const res = await fetch(`/api/items/${id}?user_id=${session?.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Could not delete');
      return;
    }
    router.push('/inventory');
  };

  if (loading || !item) {
    return <AppShell><div className="p-10 text-center text-[var(--muted)]">Loading...</div></AppShell>;
  }

  const stockValue = Number(item.current_stock) * Number(item.unit_cost);
  const stockPct = Number(item.reorder_point) > 0 ? (Number(item.current_stock) / Number(item.reorder_point)) * 100 : 100;

  return (
    <AppShell>
      <div className="flex items-center gap-2 mb-4 text-sm">
        <Link href="/inventory" className="text-[var(--primary)] hover:underline">Inventory</Link>
        <span className="text-[var(--muted)]">/</span>
        <span className="text-[var(--muted)] font-mono">{item.code}</span>
      </div>

      <PageHeader
        title={item.name}
        subtitle={item.description || ''}
      >
        {canEdit && (
          <>
            <Link href={`/stock-in?item=${item.id}`} className="btn btn-secondary">
              <IArrowDown size={16} /> Receive
            </Link>
            <Link href={`/stock-out?item=${item.id}`} className="btn btn-secondary">
              <IArrowUp size={16} /> Issue
            </Link>
            <button onClick={() => setEditing(true)} className="btn btn-secondary">
              <IEdit size={16} /> Edit
            </button>
            <button onClick={handleDelete} className="btn btn-ghost text-red-600 hover:bg-red-50">
              <ITrash size={16} />
            </button>
          </>
        )}
      </PageHeader>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Stock level card */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Current stock level</h3>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="text-4xl font-bold text-[var(--foreground)]">{num(item.current_stock)}</span>
                  <span className="text-lg text-[var(--muted)]">{item.unit}</span>
                </div>
                <div className="text-sm text-[var(--muted)] mt-1">Worth {ngn(stockValue)} at {ngn(item.unit_cost)} per {item.unit}</div>
              </div>
              <StockBadge current={Number(item.current_stock)} reorder={Number(item.reorder_point)} />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[var(--muted)]">
                <span>0</span>
                <span>Reorder: {num(item.reorder_point)} {item.unit}</span>
                <span>Reorder Qty: {num(item.reorder_qty)} {item.unit}</span>
              </div>
              <div className="relative h-3 rounded-full bg-[var(--primary-lighter)] overflow-hidden">
                <div
                  className={`h-full rounded-full ${stockPct < 30 ? 'bg-red-500' : stockPct < 80 ? 'bg-amber-500' : 'bg-[var(--primary)]'}`}
                  style={{ width: `${Math.min(100, Math.max(2, stockPct))}%` }}
                />
                <div className="absolute top-0 bottom-0 w-px bg-amber-600/60" style={{ left: '100%' }} />
              </div>
            </div>
          </div>

          {/* Transaction history */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Transaction History</h3>
              <span className="text-xs text-[var(--muted)]">{transactions.length} entries</span>
            </div>
            {transactions.length === 0 ? (
              <div className="py-8 text-center text-[var(--muted)] text-sm">No transactions yet.</div>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {transactions.map((tx) => (
                  <div key={tx.id} className="flex items-start gap-3 p-3 rounded-lg border border-[var(--border)] hover:bg-[var(--primary-lighter)] transition-colors">
                    <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                      tx.type === 'stock_in' ? 'bg-[var(--primary-light)] text-[var(--primary-dark)]' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {tx.type === 'stock_in' ? <IArrowDown size={16} /> : <IArrowUp size={16} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-sm font-semibold">
                          {tx.type === 'stock_in' ? '+' : '−'}{num(tx.quantity)} {item.unit}
                          <span className="font-normal text-[var(--muted)] ml-2 text-xs">
                            {tx.type === 'stock_in' ? 'Received' : 'Issued'}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--muted)] shrink-0">{relativeTime(tx.created_at)}</div>
                      </div>
                      {tx.project_code && (
                        <div className="text-xs mt-0.5">
                          Project: <Link href={`/projects/${tx.project_code}`} className="text-[var(--primary)] hover:underline font-medium">{tx.project_code}</Link> &middot; {tx.project_name}
                        </div>
                      )}
                      {tx.supplier_name && (
                        <div className="text-xs mt-0.5">
                          From: <span className="font-medium">{tx.supplier_name}</span>
                        </div>
                      )}
                      <div className="text-xs text-[var(--muted)] mt-1">
                        Ref: <span className="font-mono">{tx.reference}</span> &middot; {tx.user_name} &middot; {dateTimeFmt(tx.created_at)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          {/* Master data */}
          <div className="card">
            <h3 className="font-semibold mb-3">Master Data</h3>
            <dl className="space-y-2 text-sm">
              <DLRow label="Code"><span className="font-mono">{item.code}</span></DLRow>
              <DLRow label="Category">{item.category_name || '—'}</DLRow>
              <DLRow label="Location">{item.location || '—'}</DLRow>
              <DLRow label="Unit">{item.unit}</DLRow>
              <DLRow label="Unit cost">{ngn(item.unit_cost)}</DLRow>
              <DLRow label="ABC class">
                <span className={`badge ${item.abc_class === 'A' ? 'badge-green' : item.abc_class === 'B' ? 'badge-blue' : 'badge-gray'}`}>
                  {item.abc_class}
                </span>
              </DLRow>
              <DLRow label="Created">{dateTimeFmt(item.created_at)}</DLRow>
              <DLRow label="Last updated">{dateTimeFmt(item.updated_at)}</DLRow>
            </dl>
          </div>

          {/* Supplier */}
          {item.supplier_name && (
            <div className="card">
              <h3 className="font-semibold mb-3">Supplier</h3>
              <div className="text-sm">
                <div className="font-medium">{item.supplier_name}</div>
                {item.contact_person && <div className="text-[var(--muted)] mt-1">{item.contact_person}</div>}
                {item.supplier_phone && <div className="text-[var(--muted)]">{item.supplier_phone}</div>}
                {item.supplier_email && <div className="text-[var(--muted)] truncate">{item.supplier_email}</div>}
              </div>
              <Link href={`/suppliers/${item.supplier_id}`} className="text-xs text-[var(--primary)] hover:underline mt-3 inline-block">View supplier →</Link>
            </div>
          )}
        </div>
      </div>

      {editing && (
        <EditModal item={item} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />
      )}
    </AppShell>
  );
}

function DLRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between items-baseline gap-3 py-1 border-b border-[var(--border)] last:border-0">
      <dt className="text-xs text-[var(--muted)] uppercase tracking-wide font-medium">{label}</dt>
      <dd className="text-right text-[var(--foreground)]">{children}</dd>
    </div>
  );
}

function EditModal({ item, onClose, onSaved }: { item: ItemDetail; onClose: () => void; onSaved: () => void }) {
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: number; name: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    code: item.code,
    name: item.name,
    description: item.description || '',
    unit: item.unit,
    unit_cost: String(item.unit_cost),
    reorder_point: String(item.reorder_point),
    reorder_qty: String(item.reorder_qty),
    location: item.location || '',
    abc_class: item.abc_class,
    category_id: '',
    supplier_id: '',
  });

  useEffect(() => {
    fetch('/api/lookups').then(r => r.json()).then(d => {
      setCategories(d.categories || []);
      setSuppliers(d.suppliers || []);
      const cat = d.categories.find((c: { id: number; name: string }) => c.name === item.category_name);
      const sup = d.suppliers.find((s: { id: number; name: string }) => s.name === item.supplier_name);
      setForm(prev => ({ ...prev, category_id: cat?.id?.toString() || '', supplier_id: sup?.id?.toString() || '' }));
    });
  }, [item]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const session = getSession();
    const res = await fetch(`/api/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        category_id: form.category_id ? parseInt(form.category_id) : null,
        supplier_id: form.supplier_id ? parseInt(form.supplier_id) : null,
        unit_cost: parseFloat(form.unit_cost) || 0,
        reorder_point: parseFloat(form.reorder_point) || 0,
        reorder_qty: parseFloat(form.reorder_qty) || 0,
        user_id: session?.id,
      }),
    });
    if (res.ok) onSaved();
    else { alert('Failed to save'); setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="p-6">
          <h3 className="text-lg font-bold mb-4">Edit Item</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div><label className="label">Code</label><input type="text" value={form.code} onChange={(e) => setForm({...form, code: e.target.value})} className="input font-mono" required /></div>
            <div><label className="label">Unit</label><input type="text" value={form.unit} onChange={(e) => setForm({...form, unit: e.target.value})} className="input" required /></div>
            <div className="md:col-span-2"><label className="label">Name</label><input type="text" value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} className="input" required /></div>
            <div className="md:col-span-2"><label className="label">Description</label><textarea value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} className="input" rows={2} /></div>
            <div><label className="label">Category</label>
              <select value={form.category_id} onChange={(e) => setForm({...form, category_id: e.target.value})} className="input">
                <option value="">— None —</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div><label className="label">Supplier</label>
              <select value={form.supplier_id} onChange={(e) => setForm({...form, supplier_id: e.target.value})} className="input">
                <option value="">— None —</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div><label className="label">Unit cost (₦)</label><input type="number" step="0.01" value={form.unit_cost} onChange={(e) => setForm({...form, unit_cost: e.target.value})} className="input" /></div>
            <div><label className="label">ABC Class</label>
              <select value={form.abc_class} onChange={(e) => setForm({...form, abc_class: e.target.value})} className="input">
                <option value="A">A</option><option value="B">B</option><option value="C">C</option>
              </select>
            </div>
            <div><label className="label">Reorder point</label><input type="number" step="0.01" value={form.reorder_point} onChange={(e) => setForm({...form, reorder_point: e.target.value})} className="input" /></div>
            <div><label className="label">Reorder quantity</label><input type="number" step="0.01" value={form.reorder_qty} onChange={(e) => setForm({...form, reorder_qty: e.target.value})} className="input" /></div>
            <div className="md:col-span-2"><label className="label">Location</label><input type="text" value={form.location} onChange={(e) => setForm({...form, location: e.target.value})} className="input" /></div>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn btn-primary">{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
