import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireSession, requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireSession(req);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const rows = await sql`
      SELECT s.*, COUNT(DISTINCT i.id)::int AS items_supplied,
             COALESCE(SUM(CASE WHEN t.type='stock_in' THEN t.quantity * COALESCE(t.unit_cost, i.unit_cost) ELSE 0 END), 0)::float AS total_value
      FROM suppliers s
      LEFT JOIN items i ON i.supplier_id = s.id
      LEFT JOIN transactions t ON t.supplier_id = s.id
      GROUP BY s.id ORDER BY s.name
    `;
    return NextResponse.json({ suppliers: rows });
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = requireRole(req, ['admin', 'manager', 'procurement']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { name, contact_person, email, phone, address, rating } = await req.json();
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });
    const [row] = await sql`
      INSERT INTO suppliers (name, contact_person, email, phone, address, rating)
      VALUES (${name}, ${contact_person || null}, ${email || null}, ${phone || null}, ${address || null}, ${rating || null})
      RETURNING *
    `;
    await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${auth.session.id}, 'create_supplier', 'supplier', ${row.id}, ${'Added supplier ' + name})`;
    return NextResponse.json({ supplier: row });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
