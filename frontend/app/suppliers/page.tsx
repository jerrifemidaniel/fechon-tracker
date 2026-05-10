'use client';

import { useEffect, useState } from 'react';
import AppShell, { PageHeader } from '@/components/AppShell';
import { IPlus, ITruck } from '@/components/Icons';
import { ngn } from '@/lib/format';
import { getSession } from '@/lib/session';

interface Supplier {
  id: number; name: string; contact_person: string; email: string; phone: string; address: string;
  rating: number; items_supplied: number; total_value: number;
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    const s = getSession();
    setCanEdit(s ? ['admin', 'manager', 'procurement'].includes(s.role) : false);
    refresh();
  }, []);

  const refresh = () => {
    fetch('/api/suppliers').then(r => r.json()).then(d => { setSuppliers(d.suppliers || []); setLoading(false); });
  };

  return (
    <AppShell>
      <PageHeader title="Suppliers" subtitle="Vendors and material suppliers across all projects.">
        {canEdit && (
          <button onClick={() => setShowNew(true)} className="btn btn-primary">
            <IPlus size={16} /> New Supplier
          </button>
        )}
      </PageHeader>

      {loading ? (
        <div className="py-10 text-center text-[var(--muted)]">Loading...</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map(s => (
            <div key={s.id} className="card">
              <div className="flex items-start justify-between mb-3">
                <div className="w-11 h-11 rounded-xl bg-[var(--primary-light)] text-[var(--primary-dark)] flex items-center justify-center">
                  <ITruck size={22} />
                </div>
                {s.rating && (
                  <div className="flex items-center gap-1 text-sm">
                    <span className="text-amber-500">★</span>
                    <span className="font-semibold">{Number(s.rating).toFixed(1)}</span>
                  </div>
                )}
              </div>
              <h3 className="font-semibold text-[var(--foreground)] mb-1">{s.name}</h3>
              <div className="text-sm text-[var(--muted)] space-y-0.5 mb-3">
                {s.contact_person && <div>{s.contact_person}</div>}
                {s.email && <div className="truncate">{s.email}</div>}
                {s.phone && <div>{s.phone}</div>}
                {s.address && <div className="text-xs">{s.address}</div>}
              </div>
              <div className="pt-3 border-t border-[var(--border)] grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold">Items supplied</div>
                  <div className="font-bold text-[var(--foreground)]">{s.items_supplied}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold">Total value</div>
                  <div className="font-bold text-[var(--primary-dark)]">{ngn(s.total_value)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showNew && <NewSupplierModal onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); refresh(); }} />}
    </AppShell>
  );
}

function NewSupplierModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', contact_person: '', email: '', phone: '', address: '', rating: '' });
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const session = getSession();
    const res = await fetch('/api/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, rating: form.rating ? parseFloat(form.rating) : null, user_id: session?.id }),
    });
    if (res.ok) onSaved();
    else { alert('Failed'); setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="p-6">
          <h3 className="text-lg font-bold mb-4">Add Supplier</h3>
          <div className="space-y-4">
            <div><label className="label">Company Name *</label><input required type="text" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="input" /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Contact Person</label><input type="text" value={form.contact_person} onChange={e=>setForm({...form,contact_person:e.target.value})} className="input" /></div>
              <div><label className="label">Phone</label><input type="text" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} className="input" placeholder="+234-..." /></div>
            </div>
            <div><label className="label">Email</label><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="input" /></div>
            <div><label className="label">Address</label><textarea value={form.address} onChange={e=>setForm({...form,address:e.target.value})} className="input" rows={2} /></div>
            <div><label className="label">Rating (0-5)</label><input type="number" min="0" max="5" step="0.1" value={form.rating} onChange={e=>setForm({...form,rating:e.target.value})} className="input" /></div>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn btn-primary">{saving?'Saving...':'Add Supplier'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
