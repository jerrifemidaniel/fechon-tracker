'use client';
import type { Role, User } from './db';

const KEY = 'fechon_session';

export interface Session {
  id: number;
  name: string;
  email: string;
  role: Role;
  department: string | null;
}

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setSession(s: Session | null): void {
  if (typeof window === 'undefined') return;
  if (s === null) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify(s));
}

export function hasRole(session: Session | null, roles: Role[]): boolean {
  if (!session) return false;
  return roles.includes(session.role);
}
