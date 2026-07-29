import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireSession(req);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { id } = await params;
    const [project] = await sql`SELECT * FROM projects WHERE id = ${parseInt(id)}`;
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const transactions = await sql`
      SELECT t.*, i.code AS item_code, i.name AS item_name, i.unit, i.unit_cost AS item_unit_cost,
             u.name AS user_name
      FROM transactions t
      JOIN items i ON i.id = t.item_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.project_id = ${parseInt(id)}
      ORDER BY t.created_at DESC LIMIT 100
    `;

    const summary = await sql`
      SELECT c.name AS category, COUNT(DISTINCT i.id)::int AS items,
             COALESCE(SUM(t.quantity * i.unit_cost), 0)::float AS value
      FROM transactions t
      JOIN items i ON i.id = t.item_id
      LEFT JOIN categories c ON c.id = i.category_id
      WHERE t.project_id = ${parseInt(id)} AND t.type='stock_out'
      GROUP BY c.id, c.name ORDER BY value DESC
    `;

    return NextResponse.json({ project, transactions, summary });
  } catch (err) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
