'use client';

import { useEffect, useState } from 'react';
import AppShell, { PageHeader } from '@/components/AppShell';
import { IPlus, IUsers } from '@/components/Icons';
import { dateTimeFmt, relativeTime } from '@/lib/format';
import { getSession } from '@/lib/session';
import { useRouter } from 'next/navigation';

interface User {
  id: number; name: string; email: string; role: string; department: string;
  phone: string; created_at: string; transaction_count: number; last_login: string;
}

export default function UsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => {
    const s = getSession();
    if (!s || s.role !== 'admin') {
      router.replace('/dashboard');
      return;
    }
    refresh();
  }, [router]);

  const refresh = () => {
    fetch('/api/users').then(r => r.json()).then(d => { setUsers(d.users || []); setLoading(false); });
  };

  const roleColors: Record<string, string> = {
    admin: 'badge-red',
    manager: 'badge-blue',
    procurement: 'badge-amber',
    storekeeper: 'badge-green',
    viewer: 'badge-gray',
  };

  return (
    <AppShell>
      <PageHeader title="Users" subtitle="Manage user accounts and role-based access.">
        <button onClick={() => setShowNew(true)} className="btn btn-primary"><IPlus size={16}/>New User</button>
      </PageHeader>

      {loading ? (
        <div className="py-10 text-center text-[var(--muted)]">Loading...</div>
      ) : (
        <div className="card !p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Contact</th>
                  <th className="text-right">Activity</th>
                  <th>Last Login</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[var(--primary-light)] text-[var(--primary-dark)] flex items-center justify-center font-semibold text-sm">
                          {u.name.split(' ').map(n => n[0]).slice(0,2).join('')}
                        </div>
                        <div>
                          <div className="font-medium">{u.name}</div>
                          <div className="text-xs text-[var(--muted)]">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className={`badge ${roleColors[u.role] || 'badge-gray'} capitalize`}>{u.role}</span></td>
                    <td className="text-sm">{u.department}</td>
                    <td className="text-sm text-[var(--muted)]">{u.phone}</td>
                    <td className="text-right text-sm">{u.transaction_count} tx</td>
                    <td className="text-xs text-[var(--muted)]">{u.last_login ? relativeTime(u.last_login) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showNew && <NewUserModal onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); refresh(); }} />}
    </AppShell>
  );
}

function NewUserModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'storekeeper', department: '', phone: '' });
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const session = getSession();
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, user_id: session?.id }),
    });
    if (res.ok) onSaved();
    else { const d = await res.json(); alert(d.error || 'Failed'); setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full">
        <form onSubmit={submit} className="p-6">
          <h3 className="text-lg font-bold mb-4">Add User</h3>
          <div className="space-y-4">
            <div><label className="label">Full Name *</label><input required type="text" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="input" /></div>
            <div><label className="label">Email *</label><input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="input" placeholder="user@fechon.com" /></div>
            <div><label className="label">Password *</label><input required type="text" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="input" placeholder="Initial password" /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Role *</label>
                <select required value={form.role} onChange={e=>setForm({...form,role:e.target.value})} className="input">
                  <option value="admin">Admin / MD</option>
                  <option value="manager">Operations Manager</option>
                  <option value="procurement">Procurement</option>
                  <option value="storekeeper">Storekeeper</option>
                  <option value="viewer">Viewer (read-only)</option>
                </select>
              </div>
              <div><label className="label">Department</label><input type="text" value={form.department} onChange={e=>setForm({...form,department:e.target.value})} className="input" placeholder="e.g. Warehouse" /></div>
            </div>
            <div><label className="label">Phone</label><input type="text" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} className="input" placeholder="+234-..." /></div>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn btn-primary">{saving?'Saving...':'Create User'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
