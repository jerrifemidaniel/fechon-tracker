'use client';

import { useEffect, useState } from 'react';
import AppShell, { PageHeader } from '@/components/AppShell';
import { IDownload, IChart, IClock, ITrendUp } from '@/components/Icons';
import { ngn, num, dateFmt } from '@/lib/format';

interface TopItem { id: number; code: string; name: string; unit: string; total_qty: number; total_value: number; }
interface ABC { abc_class: string; items: number; total_value: number; }
interface Monthly { month: string; in_qty: number; out_qty: number; transactions: number; }
interface SlowMover { id: number; code: string; name: string; unit: string; current_stock: number; tied_value: number; last_movement: string | null; }
interface SupplierPerf { name: string; rating: number; deliveries: number; total_value: number; }
interface Forecast {
  itemId: number; code: string; name: string; unit: string;
  currentStock: number; reorderPoint: number; dailyRate: number;
  trend: 'rising' | 'falling' | 'flat'; daysOfStockLeft: number | null;
  suggestedReorderPoint: number; reorderPointLooksLow: boolean;
}

export default function ReportsPage() {
  const [data, setData] = useState<{
    topItems: TopItem[]; abc: ABC[]; monthlyTrend: Monthly[];
    slowMovers: SlowMover[]; supplierPerf: SupplierPerf[];
  } | null>(null);
  const [forecast, setForecast] = useState<{ forecasts: Forecast[]; methodology: { windowDays: number; leadTimeDays: number } } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/reports').then(r => r.json()).then(d => { setData(d); setLoading(false); });
    fetch('/api/forecast').then(r => r.json()).then(d => setForecast(d)).catch(() => {});
  }, []);

  const exportCSV = (rows: Record<string, unknown>[], filename: string) => {
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(','), ...rows.map(r => headers.map(h => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !data) return <AppShell><div className="p-10 text-center text-[var(--muted)]">Loading...</div></AppShell>;

  const abcTotal = data.abc.reduce((s, c) => s + Number(c.total_value), 0);

  return (
    <AppShell>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Inventory performance, trends, and decision-support intelligence."
      />

      {/* Monthly trend */}
      <div className="card mb-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold flex items-center gap-2"><IChart size={16}/>Stock movement trend</h3>
            <p className="text-xs text-[var(--muted)] mt-0.5">Last 6 months</p>
          </div>
        </div>
        <MonthlyChart data={data.monthlyTrend} />
      </div>

      {/* Demand Forecast */}
      {forecast && forecast.forecasts.length > 0 && (
        <div className="card mb-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold flex items-center gap-2"><ITrendUp size={16}/>Demand Forecast &amp; Reorder Suggestions</h3>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Projected from the last {forecast.methodology.windowDays} days of stock-out activity &middot; assumes a {forecast.methodology.leadTimeDays}-day supplier lead time
              </p>
            </div>
            <button onClick={() => exportCSV(forecast.forecasts as unknown as Record<string, unknown>[], 'demand-forecast.csv')} className="btn btn-secondary text-xs"><IDownload size={14}/>Export CSV</button>
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Item</th>
                  <th>Trend</th>
                  <th className="text-right">Projected Daily Use</th>
                  <th className="text-right">Days of Stock Left</th>
                  <th className="text-right">Reorder Point (current &rarr; suggested)</th>
                </tr>
              </thead>
              <tbody>
                {forecast.forecasts.slice(0, 10).map(f => (
                  <tr key={f.itemId}>
                    <td className="font-mono text-xs">{f.code}</td>
                    <td className="font-medium">{f.name}</td>
                    <td>
                      <span className={`badge ${f.trend === 'rising' ? 'badge-amber' : f.trend === 'falling' ? 'badge-blue' : 'badge-gray'}`}>
                        {f.trend}
                      </span>
                    </td>
                    <td className="text-right font-mono">{num(f.dailyRate)} {f.unit}/day</td>
                    <td className="text-right font-mono">
                      {f.daysOfStockLeft === null ? (
                        <span className="text-[var(--muted)]">&mdash;</span>
                      ) : (
                        <span className={f.daysOfStockLeft <= 14 ? 'text-[var(--danger)] font-semibold' : ''}>
                          {f.daysOfStockLeft} days
                        </span>
                      )}
                    </td>
                    <td className="text-right font-mono">
                      {num(f.reorderPoint)}
                      {' → '}
                      <span className={f.reorderPointLooksLow ? 'text-[var(--warning)] font-semibold' : ''}>{num(f.suggestedReorderPoint)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--muted)] mt-3">
            Suggested reorder point is the projected daily consumption rate multiplied by the assumed lead time. Items where this exceeds the current reorder point are highlighted, since the current setting may no longer match actual usage.
          </p>
        </div>
      )}

      {/* ABC Analysis */}
      <div className="grid lg:grid-cols-2 gap-5 mb-5">
        <div className="card">
          <h3 className="font-semibold mb-3">ABC Analysis</h3>
          <p className="text-xs text-[var(--muted)] mb-4">Stock value distribution by ABC classification</p>
          <div className="space-y-4">
            {data.abc.map(c => {
              const pct = abcTotal > 0 ? (Number(c.total_value) / abcTotal) * 100 : 0;
              return (
                <div key={c.abc_class}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                        c.abc_class === 'A' ? 'bg-[var(--primary)] text-white' :
                        c.abc_class === 'B' ? 'bg-[var(--info)] text-white' :
                        'bg-gray-400 text-white'
                      }`}>{c.abc_class}</span>
                      <div>
                        <div className="font-semibold text-sm">Class {c.abc_class}</div>
                        <div className="text-xs text-[var(--muted)]">{c.items} items</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{ngn(c.total_value)}</div>
                      <div className="text-xs text-[var(--muted)]">{pct.toFixed(1)}% of value</div>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--primary-lighter)] overflow-hidden">
                    <div className={`h-full rounded-full ${
                      c.abc_class === 'A' ? 'bg-[var(--primary)]' : c.abc_class === 'B' ? 'bg-[var(--info)]' : 'bg-gray-400'
                    }`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-3">Supplier Performance</h3>
          <p className="text-xs text-[var(--muted)] mb-4">Top suppliers by delivered value</p>
          <div className="space-y-2">
            {data.supplierPerf.map((s, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg border border-[var(--border)]">
                <div className="w-7 h-7 rounded-full bg-[var(--primary-light)] text-[var(--primary-dark)] flex items-center justify-center text-xs font-bold">{i+1}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">{s.name}</div>
                  <div className="text-xs text-[var(--muted)]">{s.deliveries} deliveries &middot; ★ {Number(s.rating || 0).toFixed(1)}</div>
                </div>
                <div className="text-sm font-semibold">{ngn(s.total_value)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top consumed */}
      <div className="card mb-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold">Top consumed items</h3>
            <p className="text-xs text-[var(--muted)] mt-0.5">By total value issued to projects</p>
          </div>
          <button onClick={() => exportCSV(data.topItems as unknown as Record<string, unknown>[], 'top-consumed-items.csv')} className="btn btn-secondary text-xs"><IDownload size={14}/>Export CSV</button>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Code</th>
                <th>Item</th>
                <th className="text-right">Total Qty Issued</th>
                <th className="text-right">Total Value</th>
              </tr>
            </thead>
            <tbody>
              {data.topItems.map((it, i) => (
                <tr key={it.id}>
                  <td className="text-[var(--muted)]">{i+1}</td>
                  <td className="font-mono text-xs">{it.code}</td>
                  <td className="font-medium">{it.name}</td>
                  <td className="text-right font-mono">{num(it.total_qty)} {it.unit}</td>
                  <td className="text-right font-mono font-semibold">{ngn(it.total_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slow movers */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold flex items-center gap-2"><IClock size={16}/>Slow-moving inventory</h3>
            <p className="text-xs text-[var(--muted)] mt-0.5">No movement in 90+ days — capital tied up</p>
          </div>
          <button onClick={() => exportCSV(data.slowMovers as unknown as Record<string, unknown>[], 'slow-movers.csv')} className="btn btn-secondary text-xs"><IDownload size={14}/>Export CSV</button>
        </div>
        {data.slowMovers.length === 0 ? (
          <div className="py-8 text-center text-[var(--muted)] text-sm">No slow movers — all stock is turning over well.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Item</th>
                  <th className="text-right">Stock</th>
                  <th className="text-right">Tied Value</th>
                  <th>Last Movement</th>
                </tr>
              </thead>
              <tbody>
                {data.slowMovers.map(it => (
                  <tr key={it.id}>
                    <td className="font-mono text-xs">{it.code}</td>
                    <td className="font-medium">{it.name}</td>
                    <td className="text-right font-mono">{num(it.current_stock)} {it.unit}</td>
                    <td className="text-right font-mono font-semibold text-amber-700">{ngn(it.tied_value)}</td>
                    <td className="text-xs text-[var(--muted)]">{it.last_movement ? dateFmt(it.last_movement) : 'Never'}</td>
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

function MonthlyChart({ data }: { data: Monthly[] }) {
  if (data.length === 0) return <div className="h-48 flex items-center justify-center text-[var(--muted)] text-sm">No data</div>;
  const max = Math.max(...data.map(d => Math.max(Number(d.in_qty), Number(d.out_qty))), 1);
  const h = 200;
  return (
    <div>
      <div className="flex items-end justify-between gap-3 h-[200px]">
        {data.map(m => {
          const inH = (Number(m.in_qty) / max) * h;
          const outH = (Number(m.out_qty) / max) * h;
          return (
            <div key={m.month} className="flex-1 flex items-end gap-1 h-full">
              <div className="flex-1 bg-[var(--primary)] rounded-t flex items-start justify-center" style={{ height: `${Math.max(2, inH)}px` }} title={`In: ${m.in_qty.toFixed(0)}`}>
                <span className="text-[10px] text-white font-semibold mt-1 px-1">{num(m.in_qty).slice(0, 4)}</span>
              </div>
              <div className="flex-1 bg-[#9bc5a8] rounded-t flex items-start justify-center" style={{ height: `${Math.max(2, outH)}px` }} title={`Out: ${m.out_qty.toFixed(0)}`}>
                <span className="text-[10px] text-white font-semibold mt-1 px-1">{num(m.out_qty).slice(0, 4)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-3 text-xs text-[var(--muted)] gap-3">
        {data.map(m => <span key={m.month} className="flex-1 text-center font-medium">{m.month}</span>)}
      </div>
      <div className="flex gap-5 justify-center mt-3 text-xs">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[var(--primary)]"/>Received</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[#9bc5a8]"/>Issued</span>
      </div>
    </div>
  );
}
