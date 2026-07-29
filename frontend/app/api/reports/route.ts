import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireRole(req, ['admin', 'manager', 'procurement']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    // Top consumed items
    const topItems = await sql`
      SELECT i.id, i.code, i.name, i.unit, i.unit_cost,
             COALESCE(SUM(t.quantity), 0)::float AS total_qty,
             COALESCE(SUM(t.quantity * i.unit_cost), 0)::float AS total_value
      FROM items i
      LEFT JOIN transactions t ON t.item_id = i.id AND t.type='stock_out'
      GROUP BY i.id ORDER BY total_value DESC LIMIT 10
    `;

    // ABC analysis
    const abc = await sql`
      SELECT abc_class, COUNT(*)::int AS items,
             COALESCE(SUM(current_stock * unit_cost), 0)::float AS total_value
      FROM items GROUP BY abc_class ORDER BY abc_class
    `;

    // Monthly trend (last 6 months)
    const monthlyTrend = await sql`
      SELECT
        TO_CHAR(date_trunc('month', created_at), 'Mon YYYY') AS month,
        date_trunc('month', created_at) AS sort_key,
        SUM(CASE WHEN type='stock_in' THEN quantity ELSE 0 END)::float AS in_qty,
        SUM(CASE WHEN type='stock_out' THEN quantity ELSE 0 END)::float AS out_qty,
        COUNT(*)::int AS transactions
      FROM transactions
      WHERE created_at >= date_trunc('month', CURRENT_DATE) - INTERVAL '5 months'
      GROUP BY sort_key ORDER BY sort_key ASC
    `;

    // Slow movers
    const slowMovers = await sql`
      SELECT i.id, i.code, i.name, i.unit, i.current_stock, i.unit_cost,
             (i.current_stock * i.unit_cost)::float AS tied_value,
             MAX(t.created_at) AS last_movement
      FROM items i
      LEFT JOIN transactions t ON t.item_id = i.id AND t.type='stock_out'
      WHERE i.current_stock > 0
      GROUP BY i.id
      HAVING MAX(t.created_at) IS NULL OR MAX(t.created_at) < CURRENT_DATE - INTERVAL '90 days'
      ORDER BY tied_value DESC LIMIT 10
    `;

    // Supplier performance
    const supplierPerf = await sql`
      SELECT s.name, s.rating,
             COUNT(DISTINCT t.id)::int AS deliveries,
             COALESCE(SUM(t.quantity * COALESCE(t.unit_cost, 0)), 0)::float AS total_value
      FROM suppliers s
      LEFT JOIN transactions t ON t.supplier_id = s.id AND t.type='stock_in'
      GROUP BY s.id ORDER BY total_value DESC LIMIT 8
    `;

    return NextResponse.json({ topItems, abc, monthlyTrend, slowMovers, supplierPerf });
  } catch (err) {
    console.error('Reports error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
