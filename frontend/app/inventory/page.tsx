'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AppShell, { PageHeader, StockBadge } from '@/components/AppShell';
import { IPlus, ISearch, IFilter, IBox } from '@/components/Icons';
import { ngn, num } from '@/lib/format';
import { getSession } from '@/lib/session';

interface ItemRow {
  id: number;
  code: string;
  name: string;
  description: string | null;
  category_name: string | null;
  supplier_name: string | null;
  unit: string;
  unit_cost: number;
  current_stock: number;
  reorder_point: number;
  reorder_qty: number;
  location: string | null;
  abc_class: string;
}

function InventoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<ItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<string>(searchParams.get('filter') || 'all');
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [categoryId, setCategoryId] = useState<string>('');
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    const s = getSession();
    setCanEdit(s ? ['admin', 'manager', 'storekeeper'].includes(s.role) : false);
    fetch('/api/lookups').then(r => r.json()).then(d => setCategories(d.categories || []));
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (filter !== 'all') params.set('filter', filter);
    if (categoryId) params.set('category', categoryId);
    fetch(`/api/items?${params}`)
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setLoading(false); });
  }, [q, filter, categoryId]);

  const totalValue = items.reduce((s, i) => s + (Number(i.current_stock) * Number(i.unit_cost)), 0);
  const lowCount = items.filter(i => Number(i.current_stock) <= Number(i.reorder_point) && Number(i.current_stock) > 0).length;
  const outCount = items.filter(i => Number(i.current_stock) <= 0).length;

  return (
    <AppShell>
      <PageHeader
        title="Inventory Items"
        subtitle="Master data for all materials, equipment, and consumables."
      >
        {canEdit && (
          <Link href="/inventory/new" className="btn btn-primary">
            <IPlus size={16} /> Add Item
          </Link>
        )}
      </PageHeader>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <SummaryStat label="Total items" value={items.length.toString()} />
        <SummaryStat label="Total value" value={ngn(totalValue)} />
        <SummaryStat label="Low stock" value={lowCount.toString()} tone="warning" />
        <SummaryStat label="Out of stock" value={outCount.toString()} tone="danger" />
      </div>

      <div className="card mb-4 !p-3">
        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <ISearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              placeholder="Search by code, name, or description..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input pl-9"
            />
          </div>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input md:w-56">
            <option value="">All categories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="input md:w-44">
            <option value="all">All stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>
        </div>
      </div>

      <div className="card !p-0 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-[var(--muted)]">Loading inventory...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-[var(--muted)]">
            <IBox size={40} className="mx-auto mb-3 opacity-50" />
            <div className="font-medium">No items match your search</div>
            <div className="text-sm mt-1">Try a different filter or category.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Item</th>
                  <th>Category</th>
                  <th className="text-right">Stock</th>
                  <th className="text-right">Reorder pt</th>
                  <th>Status</th>
                  <th className="text-right">Unit cost</th>
                  <th className="text-right">Value</th>
                  <th>Class</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr
                    key={it.id}
                    onClick={() => router.push(`/inventory/${it.id}`)}
                    className="cursor-pointer"
                  >
                    <td className="font-mono text-xs text-[var(--muted)]">{it.code}</td>
                    <td>
                      <div className="font-medium text-[var(--foreground)]">{it.name}</div>
                      <div className="text-xs text-[var(--muted)] truncate max-w-xs">{it.location}</div>
                    </td>
                    <td><span className="text-xs">{it.category_name || '—'}</span></td>
                    <td className="text-right font-mono">{num(it.current_stock)} <span className="text-[var(--muted)] text-xs">{it.unit}</span></td>
                    <td className="text-right font-mono text-[var(--muted)] text-sm">{num(it.reorder_point)}</td>
                    <td><StockBadge current={Number(it.current_stock)} reorder={Number(it.reorder_point)} /></td>
                    <td className="text-right font-mono text-sm">{ngn(it.unit_cost)}</td>
                    <td className="text-right font-mono font-semibold text-sm">{ngn(Number(it.current_stock) * Number(it.unit_cost))}</td>
                    <td>
                      <span className={`badge ${it.abc_class === 'A' ? 'badge-green' : it.abc_class === 'B' ? 'badge-blue' : 'badge-gray'}`}>
                        {it.abc_class}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: string; tone?: 'warning' | 'danger' }) {
  const color = tone === 'warning' ? 'text-amber-700' : tone === 'danger' ? 'text-red-700' : 'text-[var(--foreground)]';
  return (
    <div className="card !p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{label}</div>
      <div className={`text-xl font-bold mt-1 ${color}`}>{value}</div>
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-[var(--muted)]">Loading...</div>}>
      <InventoryContent />
    </Suspense>
  );
}
