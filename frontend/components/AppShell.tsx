'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Logo from './Logo';
import {
  IDashboard, IBox, IArrowDown, IArrowUp, IBuilding, ITruck, IChart,
  IShield, IUsers, ICart, ILogOut, IAlert,
} from './Icons';
import { getSession, setSession, type Session } from '@/lib/session';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', Icon: IDashboard, roles: ['admin','manager','storekeeper','procurement','viewer'] },
  { href: '/inventory', label: 'Inventory Items', Icon: IBox, roles: ['admin','manager','storekeeper','procurement','viewer'] },
  { href: '/stock-in', label: 'Receive Stock', Icon: IArrowDown, roles: ['admin','manager','storekeeper'] },
  { href: '/stock-out', label: 'Issue Stock', Icon: IArrowUp, roles: ['admin','manager','storekeeper'] },
  { href: '/projects', label: 'Projects', Icon: IBuilding, roles: ['admin','manager','storekeeper','procurement','viewer'] },
  { href: '/suppliers', label: 'Suppliers', Icon: ITruck, roles: ['admin','manager','procurement'] },
  { href: '/purchase-orders', label: 'Purchase Orders', Icon: ICart, roles: ['admin','manager','procurement'] },
  { href: '/audit', label: 'Audit & Cycle Count', Icon: IShield, roles: ['admin','manager','storekeeper'] },
  { href: '/reports', label: 'Reports & Analytics', Icon: IChart, roles: ['admin','manager','procurement'] },
  { href: '/users', label: 'Users', Icon: IUsers, roles: ['admin'] },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSess] = useState<Session | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace('/');
      return;
    }
    setSess(s);
  }, [router]);

  if (!session) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-sm text-[var(--muted)]">Loading...</div>
      </div>
    );
  }

  const handleLogout = () => {
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setSession(null);
    router.replace('/');
  };

  const visibleItems = NAV_ITEMS.filter(item => item.roles.includes(session.role));

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`${mobileOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 fixed md:static z-40 w-72 h-full bg-white border-r border-[var(--border)] flex flex-col transition-transform`}
      >
        <div className="px-5 py-5 border-b border-[var(--border)]">
          <Logo />
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {visibleItems.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <Link key={href} href={href} className={`nav-link ${active ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border)]">
          <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[var(--primary-lighter)]">
            <div className="w-9 h-9 rounded-full bg-[var(--primary)] text-white flex items-center justify-center font-semibold text-sm">
              {session.name.split(' ').map(n => n[0]).slice(0,2).join('')}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold truncate">{session.name}</div>
              <div className="text-xs text-[var(--muted)] capitalize">{session.role}</div>
            </div>
            <button
              onClick={handleLogout}
              className="text-[var(--muted)] hover:text-[var(--danger)] p-1.5 rounded transition-colors"
              title="Sign out"
            >
              <ILogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/30 z-30"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-[var(--background)]">
        <div className="md:hidden sticky top-0 z-20 bg-white border-b border-[var(--border)] px-4 py-3 flex items-center justify-between">
          <Logo size={28} />
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg hover:bg-[var(--primary-lighter)]"
            aria-label="Menu"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>
        <div className="p-6 md:p-8 max-w-[1600px] mx-auto">{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl md:text-[1.7rem] font-bold tracking-tight text-[var(--foreground)]">{title}</h1>
        {subtitle && <p className="text-sm text-[var(--muted)] mt-1">{subtitle}</p>}
      </div>
      {children && <div className="flex items-center gap-2 flex-wrap">{children}</div>}
    </div>
  );
}

export function StockBadge({ current, reorder }: { current: number; reorder: number }) {
  if (current <= 0) return <span className="badge badge-red">Out of Stock</span>;
  if (current <= reorder) return <span className="badge badge-amber">Low Stock</span>;
  if (current <= reorder * 1.5) return <span className="badge badge-blue">Reorder Soon</span>;
  return <span className="badge badge-green">In Stock</span>;
}

export function AlertCallout({ count, label, href }: { count: number; label: string; href: string }) {
  if (count === 0) return null;
  return (
    <Link href={href} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-sm hover:bg-amber-100 transition-colors">
      <IAlert size={14} />
      <span>{count} {label}</span>
    </Link>
  );
}
