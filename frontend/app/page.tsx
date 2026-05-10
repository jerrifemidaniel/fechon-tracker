'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import { setSession, getSession } from '@/lib/session';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (getSession()) router.replace('/dashboard');
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      setSession(data.user);
      router.push('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = (em: string, pw: string) => {
    setEmail(em);
    setPassword(pw);
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex flex-col w-1/2 bg-gradient-to-br from-[#2f9e62] to-[#1f6d44] text-white p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <svg viewBox="0 0 800 800" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
            <pattern id="grid" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0L0 0L0 40" stroke="white" strokeWidth="1" fill="none" />
            </pattern>
            <rect width="800" height="800" fill="url(#grid)" />
          </svg>
        </div>

        <div className="relative z-10">
          <Logo textColor="white" size={36} />
        </div>

        <div className="flex-1 flex flex-col justify-center relative z-10 max-w-md">
          <h2 className="text-4xl font-bold leading-tight mb-4">
            Web-based inventory management for engineering firms.
          </h2>
          <p className="text-white/85 text-lg leading-relaxed mb-8">
            Built for Fechon Engineering Company Limited. Real-time tracking, automated reordering, and full audit trail across warehouses and job sites.
          </p>

          <div className="grid grid-cols-2 gap-4">
            {[
              { label: 'Real-time tracking', value: 'Live stock data' },
              { label: 'Multi-site support', value: 'Warehouses & sites' },
              { label: 'Role-based access', value: 'Secure & audited' },
              { label: 'Auto reordering', value: 'Never stock out' },
            ].map((f, i) => (
              <div key={i} className="bg-white/10 rounded-lg p-3 backdrop-blur-sm border border-white/15">
                <div className="text-xs text-white/70 uppercase tracking-wide font-medium">{f.label}</div>
                <div className="text-sm font-semibold mt-1">{f.value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-sm text-white/70">
          Fechon Engineering Company Limited &middot; Port Harcourt, Nigeria
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 flex justify-center">
            <Logo size={36} />
          </div>

          <div className="mb-8">
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--foreground)]">Sign in</h1>
            <p className="text-[var(--muted)] mt-1.5 text-sm">
              Welcome back. Access your inventory dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Email address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@fechon.com"
                className="input"
                required
                autoComplete="email"
              />
            </div>

            <div>
              <label className="label">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input"
                required
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm p-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full justify-center py-2.5"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[var(--border)]">
            <p className="text-xs text-[var(--muted)] uppercase tracking-wider font-semibold mb-3">
              Quick access — demo accounts
            </p>
            <div className="space-y-2">
              {[
                { name: 'Engr. Adewale Okonkwo', role: 'Admin / MD', email: 'adewale@fechon.com', pw: 'admin123' },
                { name: 'Chinonso Okafor', role: 'Operations Manager', email: 'chinonso@fechon.com', pw: 'manager123' },
                { name: 'Funmi Adebayo', role: 'Storekeeper', email: 'funmi@fechon.com', pw: 'store123' },
                { name: 'Ngozi Eze', role: 'Procurement Officer', email: 'ngozi@fechon.com', pw: 'procure123' },
              ].map((u) => (
                <button
                  key={u.email}
                  type="button"
                  onClick={() => quickLogin(u.email, u.pw)}
                  className="w-full text-left p-2.5 rounded-lg border border-[var(--border)] hover:border-[var(--primary)] hover:bg-[var(--primary-lighter)] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium text-[var(--foreground)]">{u.name}</div>
                      <div className="text-xs text-[var(--muted)]">{u.role} &middot; {u.email}</div>
                    </div>
                    <div className="text-xs text-[var(--primary)] font-medium">Fill →</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
