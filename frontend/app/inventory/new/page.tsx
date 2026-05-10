'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell, { PageHeader } from '@/components/AppShell';
import { getSession } from '@/lib/session';

export default function NewItemPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: number; name: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    category_id: '',
    supplier_id: '',
    unit: 'pcs',
    unit_cost: '',
    current_stock: '',
    reorder_point: '',
    reorder_qty: '',
    location: '',
    abc_class: 'C',
  });

  useEffect(() => {
    fetch('/api/lookups').then(r => r.json()).then(d => {
      setCategories(d.categories || []);
      setSuppliers(d.suppliers || []);
    });
  }, []);

  const handleChange = (field: string, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const session = getSession();
      const res = await fetch('/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          category_id: form.category_id ? parseInt(form.category_id) : null,
          supplier_id: form.supplier_id ? parseInt(form.supplier_id) : null,
          unit_cost: form.unit_cost ? parseFloat(form.unit_cost) : 0,
          current_stock: form.current_stock ? parseFloat(form.current_stock) : 0,
          reorder_point: form.reorder_point ? parseFloat(form.reorder_point) : 0,
          reorder_qty: form.reorder_qty ? parseFloat(form.reorder_qty) : 0,
          user_id: session?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      router.push(`/inventory/${data.item.id}`);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Add New Item"
        subtitle="Register a new inventory item with full master data."
      >
        <Link href="/inventory" className="btn btn-secondary">Cancel</Link>
      </PageHeader>

      <form onSubmit={submit} className="card max-w-4xl">
        <div className="grid md:grid-cols-2 gap-5">
          <div>
            <label className="label">Item Code <span className="text-red-500">*</span></label>
            <input type="text" required value={form.code} onChange={(e) => handleChange('code', e.target.value.toUpperCase())} className="input font-mono" placeholder="e.g. PIP-009" />
            <p className="text-xs text-[var(--muted)] mt-1">Must be unique. Use category prefix (PIP, CON, ELE, etc.).</p>
          </div>
          <div>
            <label className="label">ABC Class</label>
            <select value={form.abc_class} onChange={(e) => handleChange('abc_class', e.target.value)} className="input">
              <option value="A">A — High value, tight control</option>
              <option value="B">B — Medium value, moderate control</option>
              <option value="C">C — Low value, minimal control</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="label">Item Name <span className="text-red-500">*</span></label>
            <input type="text" required value={form.name} onChange={(e) => handleChange('name', e.target.value)} className="input" placeholder="e.g. Steel Pipe Schedule 40 - 2&quot;" />
          </div>

          <div className="md:col-span-2">
            <label className="label">Description</label>
            <textarea value={form.description} onChange={(e) => handleChange('description', e.target.value)} className="input" rows={2} placeholder="Specifications, brand, dimensions..." />
          </div>

          <div>
            <label className="label">Category</label>
            <select value={form.category_id} onChange={(e) => handleChange('category_id', e.target.value)} className="input">
              <option value="">— Select category —</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <label className="label">Default Supplier</label>
            <select value={form.supplier_id} onChange={(e) => handleChange('supplier_id', e.target.value)} className="input">
              <option value="">— None —</option>
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div>
            <label className="label">Unit of Measure <span className="text-red-500">*</span></label>
            <select required value={form.unit} onChange={(e) => handleChange('unit', e.target.value)} className="input">
              {['pcs', 'kg', 'bag', 'length', 'meter', 'ream', 'pack', 'set', 'pair', 'pail', 'can', 'cyl', 'ton', 'liter'].map(u => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Unit Cost (₦)</label>
            <input type="number" step="0.01" min="0" value={form.unit_cost} onChange={(e) => handleChange('unit_cost', e.target.value)} className="input" placeholder="0.00" />
          </div>

          <div>
            <label className="label">Opening Stock</label>
            <input type="number" step="0.01" min="0" value={form.current_stock} onChange={(e) => handleChange('current_stock', e.target.value)} className="input" placeholder="0" />
          </div>

          <div>
            <label className="label">Storage Location</label>
            <input type="text" value={form.location} onChange={(e) => handleChange('location', e.target.value)} className="input" placeholder="e.g. Warehouse A — Rack 3" />
          </div>

          <div>
            <label className="label">Reorder Point</label>
            <input type="number" step="0.01" min="0" value={form.reorder_point} onChange={(e) => handleChange('reorder_point', e.target.value)} className="input" placeholder="0" />
            <p className="text-xs text-[var(--muted)] mt-1">Alert when stock reaches this level.</p>
          </div>

          <div>
            <label className="label">Reorder Quantity</label>
            <input type="number" step="0.01" min="0" value={form.reorder_qty} onChange={(e) => handleChange('reorder_qty', e.target.value)} className="input" placeholder="0" />
            <p className="text-xs text-[var(--muted)] mt-1">Default purchase order quantity.</p>
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm p-3">{error}</div>
        )}

        <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-[var(--border)]">
          <Link href="/inventory" className="btn btn-secondary">Cancel</Link>
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? 'Saving...' : 'Save Item'}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
