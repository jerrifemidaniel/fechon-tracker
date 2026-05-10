'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell, { PageHeader } from '@/components/AppShell';
import { IPlus, IBuilding } from '@/components/Icons';
import { ngn, dateFmt } from '@/lib/format';
import { getSession } from '@/lib/session';

interface Project {
  id: number;
  code: string;
  name: string;
  client: string;
  location: string;
  manager: string;
  status: string;
  start_date: string;
  end_date: string;
  budget: number;
  consumed_value: number;
  transactions: number;
}

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [canEdit, setCanEdit] = useState(false);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => {
    const s = getSession();
    setCanEdit(s ? ['admin', 'manager'].includes(s.role) : false);
    fetch('/api/projects').then(r => r.json()).then(d => { setProjects(d.projects || []); setLoading(false); });
  }, []);

  const filtered = projects.filter(p => filter === 'all' || p.status === filter);

  return (
    <AppShell>
      <PageHeader
        title="Projects"
        subtitle="Engineering projects and job sites consuming materials from inventory."
      >
        {canEdit && (
          <button onClick={() => setShowNew(true)} className="btn btn-primary">
            <IPlus size={16} /> New Project
          </button>
        )}
      </PageHeader>

      <div className="flex flex-wrap gap-2 mb-5">
        {['all', 'active', 'planning', 'completed'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${
              filter === f ? 'bg-[var(--primary)] text-white' : 'bg-white border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--primary-lighter)]'
            }`}>
            {f} {f !== 'all' && `(${projects.filter(p => p.status === f).length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-10 text-center text-[var(--muted)]">Loading...</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const consumed = Number(p.consumed_value);
            const budget = Number(p.budget) || 0;
            const pct = budget > 0 ? Math.min(100, (consumed / budget) * 100) : 0;
            return (
              <div
                key={p.id}
                onClick={() => router.push(`/projects/${p.id}`)}
                className="card cursor-pointer hover:border-[var(--primary)] transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-mono text-[var(--muted)]">{p.code}</div>
                    <h3 className="font-semibold text-[var(--foreground)] truncate mt-0.5">{p.name}</h3>
                  </div>
                  <span className={`badge ${
                    p.status === 'active' ? 'badge-green' :
                    p.status === 'planning' ? 'badge-blue' :
                    p.status === 'completed' ? 'badge-gray' : 'badge-amber'
                  }`}>
                    {p.status}
                  </span>
                </div>
                <div className="text-sm text-[var(--muted)] mb-3 space-y-1">
                  <div><strong className="text-[var(--foreground)]">Client:</strong> {p.client}</div>
                  <div><strong className="text-[var(--foreground)]">Site:</strong> {p.location}</div>
                  <div><strong className="text-[var(--foreground)]">Manager:</strong> {p.manager}</div>
                </div>
                <div className="text-xs text-[var(--muted)] mb-2">
                  {dateFmt(p.start_date)} → {dateFmt(p.end_date)}
                </div>
                <div className="pt-3 border-t border-[var(--border)]">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[var(--muted)]">Materials consumed</span>
                    <span className="font-semibold text-[var(--foreground)]">{ngn(consumed)} <span className="text-[var(--muted)] font-normal">/ {ngn(budget)}</span></span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--primary-lighter)] overflow-hidden">
                    <div className="h-full bg-[var(--primary)] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-[11px] text-[var(--muted)] mt-1.5">{p.transactions} transactions</div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full text-center py-10 text-[var(--muted)]">
              <IBuilding size={40} className="mx-auto mb-3 opacity-50" />
              No projects in this category
            </div>
          )}
        </div>
      )}

      {showNew && <NewProjectModal onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); fetch('/api/projects').then(r=>r.json()).then(d => setProjects(d.projects || [])); }} />}
    </AppShell>
  );
}

function NewProjectModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    code: '', name: '', client: '', location: '', manager: '', status: 'active',
    start_date: '', end_date: '', budget: '',
  });
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const session = getSession();
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, budget: form.budget ? parseFloat(form.budget) : null, user_id: session?.id }),
    });
    if (res.ok) onSaved();
    else { alert('Failed'); setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="p-6">
          <h3 className="text-lg font-bold mb-4">New Project</h3>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Project Code *</label><input required type="text" value={form.code} onChange={(e)=>setForm({...form,code:e.target.value})} className="input font-mono" placeholder="FCN-2026-006" /></div>
            <div><label className="label">Status</label>
              <select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})} className="input">
                <option value="active">Active</option><option value="planning">Planning</option><option value="completed">Completed</option><option value="on-hold">On hold</option>
              </select>
            </div>
            <div className="col-span-2"><label className="label">Name *</label><input required type="text" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} className="input" /></div>
            <div><label className="label">Client</label><input type="text" value={form.client} onChange={(e)=>setForm({...form,client:e.target.value})} className="input" /></div>
            <div><label className="label">Manager</label><input type="text" value={form.manager} onChange={(e)=>setForm({...form,manager:e.target.value})} className="input" /></div>
            <div className="col-span-2"><label className="label">Location / Job Site</label><input type="text" value={form.location} onChange={(e)=>setForm({...form,location:e.target.value})} className="input" /></div>
            <div><label className="label">Start Date</label><input type="date" value={form.start_date} onChange={(e)=>setForm({...form,start_date:e.target.value})} className="input" /></div>
            <div><label className="label">End Date</label><input type="date" value={form.end_date} onChange={(e)=>setForm({...form,end_date:e.target.value})} className="input" /></div>
            <div className="col-span-2"><label className="label">Budget (₦)</label><input type="number" step="1000" value={form.budget} onChange={(e)=>setForm({...form,budget:e.target.value})} className="input" /></div>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn btn-primary">{saving?'Saving...':'Create Project'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
