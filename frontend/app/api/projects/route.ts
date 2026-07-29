import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireSession, requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireSession(req);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const rows = await sql`
      SELECT p.*,
             COALESCE(SUM(CASE WHEN t.type='stock_out' THEN t.quantity * i.unit_cost ELSE 0 END), 0)::float AS consumed_value,
             COUNT(t.id)::int AS transactions
      FROM projects p
      LEFT JOIN transactions t ON t.project_id = p.id
      LEFT JOIN items i ON i.id = t.item_id
      GROUP BY p.id
      ORDER BY (p.status = 'active') DESC, p.created_at DESC
    `;
    return NextResponse.json({ projects: rows });
  } catch (err) {
    console.error('Projects GET error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = requireRole(req, ['admin', 'manager']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { code, name, client, location, manager, status, start_date, end_date, budget } = await req.json();
    if (!code || !name) return NextResponse.json({ error: 'Code and name required' }, { status: 400 });
    const [row] = await sql`
      INSERT INTO projects (code, name, client, location, manager, status, start_date, end_date, budget)
      VALUES (${code}, ${name}, ${client || null}, ${location || null}, ${manager || null}, ${status || 'active'},
              ${start_date || null}, ${end_date || null}, ${budget || null})
      RETURNING *
    `;
    await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${auth.session.id}, 'create_project', 'project', ${row.id}, ${'Created project ' + code})`;
    return NextResponse.json({ project: row });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
