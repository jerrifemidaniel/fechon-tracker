import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireSession(req);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const [itemCount] = await sql`SELECT COUNT(*)::int AS n FROM items`;
    const [totalValueRow] = await sql`SELECT COALESCE(SUM(current_stock * unit_cost), 0)::float AS v FROM items`;
    const [lowStockCount] = await sql`SELECT COUNT(*)::int AS n FROM items WHERE current_stock <= reorder_point AND current_stock > 0`;
    const [outOfStockCount] = await sql`SELECT COUNT(*)::int AS n FROM items WHERE current_stock <= 0`;
    const [activeProjects] = await sql`SELECT COUNT(*)::int AS n FROM projects WHERE status = 'active'`;
    const [pendingPOs] = await sql`SELECT COUNT(*)::int AS n FROM purchase_orders WHERE status = 'pending'`;
    const [supplierCount] = await sql`SELECT COUNT(*)::int AS n FROM suppliers`;
    const [userCount] = await sql`SELECT COUNT(*)::int AS n FROM users`;

    const [stockInThisMonth] = await sql`
      SELECT COALESCE(SUM(quantity), 0)::float AS v FROM transactions
      WHERE type = 'stock_in' AND created_at >= date_trunc('month', CURRENT_DATE)
    `;
    const [stockOutThisMonth] = await sql`
      SELECT COALESCE(SUM(quantity), 0)::float AS v FROM transactions
      WHERE type = 'stock_out' AND created_at >= date_trunc('month', CURRENT_DATE)
    `;

    // Recent transactions
    const recent = await sql`
      SELECT t.id, t.type, t.quantity, t.reference, t.created_at,
             i.code AS item_code, i.name AS item_name, i.unit,
             p.code AS project_code, p.name AS project_name,
             u.name AS user_name
      FROM transactions t
      JOIN items i ON i.id = t.item_id
      LEFT JOIN projects p ON p.id = t.project_id
      LEFT JOIN users u ON u.id = t.user_id
      ORDER BY t.created_at DESC LIMIT 8
    `;

    // Low stock items
    const lowStockItems = await sql`
      SELECT i.id, i.code, i.name, i.current_stock, i.reorder_point, i.reorder_qty, i.unit, i.unit_cost,
             c.name AS category_name
      FROM items i
      LEFT JOIN categories c ON c.id = i.category_id
      WHERE i.current_stock <= i.reorder_point
      ORDER BY (i.current_stock / NULLIF(i.reorder_point, 0)) ASC
      LIMIT 6
    `;

    // Stock movement chart data (last 14 days)
    const movement = await sql`
      SELECT
        date_trunc('day', created_at)::date AS day,
        SUM(CASE WHEN type='stock_in' THEN quantity ELSE 0 END)::float AS stock_in,
        SUM(CASE WHEN type='stock_out' THEN quantity ELSE 0 END)::float AS stock_out
      FROM transactions
      WHERE created_at >= CURRENT_DATE - INTERVAL '13 days'
      GROUP BY day ORDER BY day ASC
    `;

    // Category breakdown
    const byCategory = await sql`
      SELECT c.name, COUNT(i.id)::int AS items, COALESCE(SUM(i.current_stock * i.unit_cost), 0)::float AS value
      FROM categories c
      LEFT JOIN items i ON i.category_id = c.id
      GROUP BY c.id, c.name ORDER BY value DESC
    `;

    // Top consuming projects
    const topProjects = await sql`
      SELECT p.id, p.code, p.name, p.client, p.status,
             COALESCE(SUM(t.quantity * i.unit_cost), 0)::float AS total_cost,
             COUNT(t.id)::int AS transactions
      FROM projects p
      LEFT JOIN transactions t ON t.project_id = p.id AND t.type='stock_out'
      LEFT JOIN items i ON i.id = t.item_id
      WHERE p.status = 'active'
      GROUP BY p.id ORDER BY total_cost DESC LIMIT 5
    `;

    return NextResponse.json({
      stats: {
        items: itemCount.n,
        totalValue: totalValueRow.v,
        lowStock: lowStockCount.n,
        outOfStock: outOfStockCount.n,
        activeProjects: activeProjects.n,
        pendingPOs: pendingPOs.n,
        suppliers: supplierCount.n,
        users: userCount.n,
        stockInMonth: stockInThisMonth.v,
        stockOutMonth: stockOutThisMonth.v,
      },
      recent,
      lowStockItems,
      movement,
      byCategory,
      topProjects,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
