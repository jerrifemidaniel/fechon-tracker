'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import AppShell, { PageHeader } from '@/components/AppShell';
import { IArrowUp, IArrowDown } from '@/components/Icons';
import { ngn, num, dateFmt, dateTimeFmt } from '@/lib/format';

interface Project {
  id: number; code: string; name: string; client: string; location: string;
  manager: string; status: string; start_date: string; end_date: string; budget: number;
}
interface Transaction {
  id: number; type: string; quantity: number; reference: string; created_at: string;
  item_code: string; item_name: string; unit: string; item_unit_cost: number; user_name: string;
}
interface Summary { category: string; items: number; value: number; }

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [project, setProject] = useState<Project | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/projects/${id}`).then(r => r.json()).then(d => {
      setProject(d.project);
      setTransactions(d.transactions || []);
      setSummary(d.summary || []);
      setLoading(false);
    });
  }, [id]);

  if (loading || !project) {
    return <AppShell><div className="p-10 text-center text-[var(--muted)]">Loading...</div></AppShell>;
  }

  const totalConsumed = summary.reduce((s, c) => s + Number(c.value), 0);
  const budget = Number(project.budget) || 0;
  const pct = budget > 0 ? (totalConsumed / budget) * 100 : 0;

  return (
    <AppShell>
      <div className="flex items-center gap-2 mb-4 text-sm">
        <Link href="/projects" className="text-[var(--primary)] hover:underline">Projects</Link>
        <span className="text-[var(--muted)]">/</span>
        <span className="text-[var(--muted)] font-mono">{project.code}</span>
      </div>

      <PageHeader title={project.name} subtitle={`${project.client} — ${project.location}`}>
        <span className={`badge ${
          project.status === 'active' ? 'badge-green' :
          project.status === 'planning' ? 'badge-blue' :
          project.status === 'completed' ? 'badge-gray' : 'badge-amber'
        }`}>{project.status}</span>
      </PageHeader>

      <div className="grid lg:grid-cols-3 gap-5 mb-5">
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Materials consumed</div>
          <div className="text-2xl font-bold mt-1 text-[var(--foreground)]">{ngn(totalConsumed)}</div>
          <div className="text-xs text-[var(--muted)] mt-1">of {ngn(budget)} budget</div>
          <div className="mt-3 h-2 rounded-full bg-[var(--primary-lighter)] overflow-hidden">
            <div className="h-full bg-[var(--primary)] rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
          </div>
          <div className="text-xs mt-1 text-[var(--muted)]">{pct.toFixed(1)}% of budget used</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Transactions</div>
          <div className="text-2xl font-bold mt-1 text-[var(--foreground)]">{transactions.length}</div>
          <div className="text-xs text-[var(--muted)] mt-1">stock movements logged</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Timeline</div>
          <div className="text-sm font-semibold mt-1">{dateFmt(project.start_date)}</div>
          <div className="text-xs text-[var(--muted)]">to {dateFmt(project.end_date)}</div>
          <div className="text-xs mt-2 pt-2 border-t border-[var(--border)]"><strong>PM:</strong> {project.manager}</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 card">
          <h3 className="font-semibold mb-3">Material Movements</h3>
          {transactions.length === 0 ? (
            <div className="py-8 text-center text-[var(--muted)] text-sm">No materials issued to this project yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Item</th>
                    <th className="text-right">Qty</th>
                    <th>Reference</th>
                    <th className="text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.slice(0, 50).map(tx => (
                    <tr key={tx.id}>
                      <td className="text-xs text-[var(--muted)]">{dateTimeFmt(tx.created_at)}</td>
                      <td>
                        <Link href={`/inventory/${tx.id}`} className="text-[var(--primary)] hover:underline font-mono text-xs">{tx.item_code}</Link>
                        <div className="text-sm truncate max-w-xs">{tx.item_name}</div>
                      </td>
                      <td className="text-right">
                        <span className={tx.type === 'stock_out' ? 'text-amber-700' : 'text-[var(--primary-dark)]'}>
                          {tx.type === 'stock_out' ? '−' : '+'}{num(tx.quantity)} {tx.unit}
                        </span>
                      </td>
                      <td className="font-mono text-xs">{tx.reference}</td>
                      <td className="text-right font-mono text-sm">{ngn(Number(tx.quantity) * Number(tx.item_unit_cost))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="font-semibold mb-3">By Category</h3>
          {summary.length === 0 ? (
            <div className="py-4 text-center text-[var(--muted)] text-sm">No data</div>
          ) : (
            <div className="space-y-3">
              {summary.map(c => {
                const max = Math.max(...summary.map(s => Number(s.value)), 1);
                const cpct = (Number(c.value) / max) * 100;
                return (
                  <div key={c.category}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium">{c.category}</span>
                      <span className="text-xs text-[var(--muted)]">{ngn(c.value)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--primary-lighter)] overflow-hidden">
                      <div className="h-full bg-[var(--primary)]" style={{ width: `${cpct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
