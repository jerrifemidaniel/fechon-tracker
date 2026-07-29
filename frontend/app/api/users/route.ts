import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireRole, hashPassword } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireRole(req, ['admin']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const rows = await sql`
      SELECT u.id, u.name, u.email, u.role, u.department, u.phone, u.created_at,
             (SELECT COUNT(*)::int FROM transactions WHERE user_id = u.id) AS transaction_count,
             (SELECT MAX(created_at) FROM audit_logs WHERE user_id = u.id AND action='login') AS last_login
      FROM users u ORDER BY u.role, u.name
    `;
    return NextResponse.json({ users: rows });
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = requireRole(req, ['admin']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { name, email, password, role, department, phone } = await req.json();
    if (!name || !email || !password || !role) return NextResponse.json({ error: 'Required fields missing' }, { status: 400 });
    const [row] = await sql`
      INSERT INTO users (name, email, password, role, department, phone)
      VALUES (${name}, ${email}, ${hashPassword(password)}, ${role}, ${department || null}, ${phone || null})
      RETURNING id, name, email, role, department, phone, created_at
    `;
    await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${auth.session.id}, 'create_user', 'user', ${row.id}, ${'Created user ' + name + ' (' + role + ')'})`;
    return NextResponse.json({ user: row });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
