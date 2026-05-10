'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell, { PageHeader, StockBadge } from '@/components/AppShell';
import { IBox, IAlert, IBuilding, IDollar, IArrowDown, IArrowUp, ICart, ITrendUp } from '@/components/Icons';
import { ngn, num, relativeTime } from '@/lib/format';

interface DashboardData {
  stats: {
    items: number;
    totalValue: number;
    lowStock: number;
    outOfStock: number;
    activeProjects: number;
    pendingPOs: number;
    suppliers: number;
    users: number;
    stockInMonth: number;
    stockOutMonth: number;
  };
  recent: Array<{
    id: number;
    type: string;
    quantity: number;
    reference: string;
    created_at: string;
    item_code: string;
    item_name: string;
    unit: string;
    project_code: string | null;
    project_name: string | null;
    user_name: string;
  }>;
  lowStockItems: Array<{
    id: number;
    code: string;
    name: string;
    current_stock: number;
    reorder_point: number;
    reorder_qty: number;
    unit: string;
    unit_cost: number;
    category_name: string;
  }>;
  movement: Array<{ day: string; stock_in: number; stock_out: number }>;
  byCategory: Array<{ name: string; items: number; value: number }>;
  topProjects: Array<{ id: number; code: string; name: string; client: string; status: string; total_cost: number; transactions: number }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); });
  }, []);

  return (
    <AppShell>
      <PageHeader
        title="Dashboard"
        subtitle="Real-time view of inventory across warehouses and active projects."
      >
        <Link href="/stock-in" className="btn btn-secondary">
          <IArrowDown size={16} /> Receive Stock
        </Link>
        <Link href="/stock-out" className="btn btn-primary">
          <IArrowUp size={16} /> Issue Stock
        </Link>
      </PageHeader>

      {loading || !data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="card h-28 animate-pulse bg-[var(--primary-lighter)] border-0" />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Top KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard
              label="Total inventory items"
              value={data.stats.items.toString()}
              sub={`${data.stats.suppliers} suppliers`}
              icon={<IBox size={20} />}
              tone="primary"
            />
            <StatCard
              label="Total stock value"
              value={ngn(data.stats.totalValue)}
              sub="Across all warehouses"
              icon={<IDollar size={20} />}
              tone="primary"
            />
            <StatCard
              label="Low stock alerts"
              value={(data.stats.lowStock + data.stats.outOfStock).toString()}
              sub={`${data.stats.outOfStock} out of stock`}
              icon={<IAlert size={20} />}
              tone={data.stats.lowStock + data.stats.outOfStock > 0 ? 'warning' : 'primary'}
            />
            <StatCard
              label="Active projects"
              value={data.stats.activeProjects.toString()}
              sub={`${data.stats.pendingPOs} pending POs`}
              icon={<IBuilding size={20} />}
              tone="primary"
            />
          </div>

          <div className="grid lg:grid-cols-3 gap-5 mb-6">
            {/* Stock movement chart */}
            <div className="card lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-[var(--foreground)]">Stock movement</h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">Last 14 days</p>
                </div>
                <div className="flex gap-4 text-xs">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--primary)]" />
                    <span className="text-[var(--muted)]">Stock In</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#9bc5a8]" />
                    <span className="text-[var(--muted)]">Stock Out</span>
                  </span>
                </div>
              </div>
              <MovementChart data={data.movement} />
              <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-[var(--border)]">
                <div>
                  <div className="text-xs text-[var(--muted)] uppercase tracking-wider">Received this month</div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-bold text-[var(--primary)]">{num(data.stats.stockInMonth)}</span>
                    <span className="text-xs text-[var(--muted)]">units</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--muted)] uppercase tracking-wider">Issued this month</div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-bold text-[var(--primary-dark)]">{num(data.stats.stockOutMonth)}</span>
                    <span className="text-xs text-[var(--muted)]">units</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Top projects */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-[var(--foreground)]">Active projects</h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">By material consumption</p>
                </div>
                <Link href="/projects" className="text-xs text-[var(--primary)] font-medium hover:underline">View all</Link>
              </div>
              <div className="space-y-3">
                {data.topProjects.map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`} className="block group">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-[var(--muted)] font-mono">{p.code}</div>
                        <div className="font-medium text-sm text-[var(--foreground)] group-hover:text-[var(--primary)] truncate">
                          {p.name}
                        </div>
                        <div className="text-xs text-[var(--muted)] mt-0.5 truncate">{p.client}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-semibold text-[var(--foreground)]">{ngn(p.total_cost)}</div>
                        <div className="text-xs text-[var(--muted)]">{p.transactions} tx</div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            {/* Low stock alerts */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-[var(--foreground)] flex items-center gap-2">
                    <IAlert size={16} className="text-amber-600" />
                    Reorder alerts
                  </h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">Items at or below reorder point</p>
                </div>
                <Link href="/inventory?filter=low" className="text-xs text-[var(--primary)] font-medium hover:underline">View all</Link>
              </div>
              {data.lowStockItems.length === 0 ? (
                <div className="text-sm text-[var(--muted)] py-6 text-center">
                  All items are above reorder thresholds.
                </div>
              ) : (
                <div className="space-y-2">
                  {data.lowStockItems.map((it) => {
                    const pct = it.reorder_point > 0 ? Math.min(100, (it.current_stock / it.reorder_point) * 100) : 0;
                    return (
                      <Link key={it.id} href={`/inventory/${it.id}`} className="block p-3 rounded-lg border border-[var(--border)] hover:border-[var(--primary)] hover:bg-[var(--primary-lighter)] transition-colors">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono text-[var(--muted)]">{it.code}</span>
                              <StockBadge current={it.current_stock} reorder={it.reorder_point} />
                            </div>
                            <div className="font-medium text-sm text-[var(--foreground)] mt-0.5 truncate">{it.name}</div>
                            <div className="text-xs text-[var(--muted)] mt-1">
                              {num(it.current_stock)} / {num(it.reorder_point)} {it.unit} &middot; Reorder {num(it.reorder_qty)} {it.unit}
                            </div>
                            <div className="mt-2 h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${pct < 30 ? 'bg-red-500' : pct < 80 ? 'bg-amber-500' : 'bg-[var(--primary)]'}`}
                                style={{ width: `${Math.max(5, pct)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent activity */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-[var(--foreground)]">Recent activity</h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">Latest stock transactions</p>
                </div>
                <Link href="/audit" className="text-xs text-[var(--primary)] font-medium hover:underline">View all</Link>
              </div>
              <div className="space-y-2">
                {data.recent.map((tx) => (
                  <div key={tx.id} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-[var(--primary-lighter)] transition-colors">
                    <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                      tx.type === 'stock_in' ? 'bg-[var(--primary-light)] text-[var(--primary-dark)]' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {tx.type === 'stock_in' ? <IArrowDown size={16} /> : <IArrowUp size={16} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-sm">
                          <span className="font-semibold text-[var(--foreground)]">
                            {tx.type === 'stock_in' ? 'Received' : 'Issued'} {num(tx.quantity)} {tx.unit}
                          </span>
                        </div>
                        <span className="text-xs text-[var(--muted)] shrink-0">{relativeTime(tx.created_at)}</span>
                      </div>
                      <div className="text-xs text-[var(--muted)] truncate">
                        {tx.item_name}
                        {tx.project_code && <> &middot; <span className="font-medium">{tx.project_code}</span></>}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] mt-0.5">
                        by {tx.user_name} &middot; <span className="font-mono">{tx.reference}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Category breakdown */}
          <div className="card mt-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-[var(--foreground)]">Inventory by category</h3>
                <p className="text-xs text-[var(--muted)] mt-0.5">Stock value distribution</p>
              </div>
            </div>
            <CategoryBars data={data.byCategory} />
          </div>
        </>
      )}
    </AppShell>
  );
}

function StatCard({ label, value, sub, icon, tone = 'primary' }: { label: string; value: string; sub: string; icon: React.ReactNode; tone?: 'primary' | 'warning' | 'danger' }) {
  const toneClasses = tone === 'warning'
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : tone === 'danger'
    ? 'bg-red-50 text-red-700 border-red-200'
    : 'bg-[var(--primary-light)] text-[var(--primary-dark)] border-[var(--primary)]/30';
  return (
    <div className="card">
      <div className="flex items-start justify-between mb-3">
        <div className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider">{label}</div>
        <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${toneClasses}`}>
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold text-[var(--foreground)] mt-2">{value}</div>
      <div className="text-xs text-[var(--muted)] mt-1">{sub}</div>
    </div>
  );
}

function MovementChart({ data }: { data: Array<{ day: string; stock_in: number; stock_out: number }> }) {
  if (data.length === 0) {
    return <div className="h-48 flex items-center justify-center text-[var(--muted)] text-sm">No data</div>;
  }
  const max = Math.max(...data.map(d => Math.max(d.stock_in, d.stock_out)), 1);
  const chartHeight = 180;
  return (
    <div>
      <div className="flex items-end justify-between gap-1 h-[180px]">
        {data.map((d) => {
          const inH = Math.round((d.stock_in / max) * chartHeight);
          const outH = Math.round((d.stock_out / max) * chartHeight);
          return (
            <div key={d.day} className="flex-1 flex items-end gap-0.5 group relative">
              <div
                className="flex-1 bg-[var(--primary)] rounded-t hover:opacity-80 transition-opacity"
                style={{ height: `${Math.max(2, inH)}px` }}
                title={`In: ${d.stock_in.toFixed(0)}`}
              />
              <div
                className="flex-1 bg-[#9bc5a8] rounded-t hover:opacity-80 transition-opacity"
                style={{ height: `${Math.max(2, outH)}px` }}
                title={`Out: ${d.stock_out.toFixed(0)}`}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-2 text-[10px] text-[var(--muted)]">
        {data.map((d, i) => (
          <span key={d.day} className={i % 2 === 0 ? '' : 'opacity-0'}>
            {new Date(d.day).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })}
          </span>
        ))}
      </div>
    </div>
  );
}

function CategoryBars({ data }: { data: Array<{ name: string; items: number; value: number }> }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div className="space-y-2.5">
      {data.map((c) => {
        const pct = (c.value / max) * 100;
        return (
          <div key={c.name}>
            <div className="flex justify-between items-baseline text-sm mb-1">
              <span className="font-medium text-[var(--foreground)]">{c.name}</span>
              <span className="text-[var(--muted)] text-xs">
                {c.items} items &middot; <span className="font-semibold text-[var(--foreground)]">{ngn(c.value)}</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--primary-lighter)] overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[var(--primary)] to-[var(--primary-dark)] rounded-full" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
