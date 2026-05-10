'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell, { PageHeader } from '@/components/AppShell';
import { ICart, ICheck, IX, IPlus } from '@/components/Icons';
import { ngn, num, dateTimeFmt } from '@/lib/format';
import { getSession } from '@/lib/session';

interface PO {
  id: number; po_number: string; item_code: string; item_name: string; unit: string;
  supplier_name: string; quantity: number; unit_cost: number; total_cost: number;
  status: string; notes: string; created_at: string; created_by_name: string;
}

export default function PurchaseOrdersPage() {
  const [pos, setPos] = useState<PO[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [canApprove, setCanApprove] = useState(false);

  useEffect(() => {
    const s = getSession();
    setCanApprove(s ? ['admin', 'manager'].includes(s.role) : false);
    refresh();
  }, []);

  const refresh = () => {
    fetch('/api/purchase-orders').then(r => r.json()).then(d => { setPos(d.pos || []); setLoading(false); });
  };

  const action = async (id: number, act: string) => {
    const session = getSession();
    const res = await fetch(`/api/purchase-orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: act, user_id: session?.id }),
    });
    if (res.ok) refresh();
    else alert('Action failed');
  };

  const filtered = pos.filter(p => filter === 'all' || p.status === filter);

  return (
    <AppShell>
      <PageHeader
        title="Purchase Orders"
        subtitle="Automated reordering and procurement requests."
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {['all', 'pending', 'approved', 'received', 'cancelled'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${
              filter === f ? 'bg-[var(--primary)] text-white' : 'bg-white border border-[var(--border)] hover:bg-[var(--primary-lighter)]'
            }`}>
            {f} {f !== 'all' && `(${pos.filter(p => p.status === f).length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-10 text-center text-[var(--muted)]">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-10 text-[var(--muted)]">
          <ICart size={40} className="mx-auto mb-3 opacity-50" />
          No purchase orders in this category.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(po => (
            <div key={po.id} className="card">
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono font-semibold">{po.po_number}</span>
                    <span className={`badge ${
                      po.status === 'pending' ? 'badge-amber' :
                      po.status === 'approved' ? 'badge-blue' :
                      po.status === 'received' ? 'badge-green' : 'badge-gray'
                    }`}>{po.status}</span>
                  </div>
                  <div className="font-semibold">{po.item_name}</div>
                  <div className="text-sm text-[var(--muted)]">
                    <span className="font-mono">{po.item_code}</span> &middot; {num(po.quantity)} {po.unit} &middot; from {po.supplier_name}
                  </div>
                  {po.notes && <div className="text-xs text-[var(--muted)] mt-1 italic">{po.notes}</div>}
                  <div className="text-xs text-[var(--muted)] mt-1">
                    Created {dateTimeFmt(po.created_at)} {po.created_by_name && `by ${po.created_by_name}`}
                  </div>
                </div>
                <div className="md:text-right shrink-0">
                  <div className="text-2xl font-bold text-[var(--foreground)]">{ngn(po.total_cost)}</div>
                  <div className="text-xs text-[var(--muted)]">{ngn(po.unit_cost)} per {po.unit}</div>
                </div>
                {canApprove && (
                  <div className="flex gap-2 shrink-0">
                    {po.status === 'pending' && (
                      <>
                        <button onClick={() => action(po.id, 'approve')} className="btn btn-primary"><ICheck size={14}/>Approve</button>
                        <button onClick={() => action(po.id, 'cancel')} className="btn btn-secondary text-red-600"><IX size={14}/>Cancel</button>
                      </>
                    )}
                    {po.status === 'approved' && (
                      <button onClick={() => action(po.id, 'receive')} className="btn btn-primary"><ICheck size={14}/>Mark Received</button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
