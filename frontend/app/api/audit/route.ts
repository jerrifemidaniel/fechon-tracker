import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireRole(req, ['admin', 'manager', 'storekeeper']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const logs = await sql`
      SELECT a.*, u.name AS user_name, u.role AS user_role
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.user_id
      ORDER BY a.created_at DESC LIMIT 100
    `;
    return NextResponse.json({ logs });
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
