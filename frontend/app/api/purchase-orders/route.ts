import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const rows = await sql`
      SELECT po.*, i.code AS item_code, i.name AS item_name, i.unit,
             s.name AS supplier_name, u.name AS created_by_name
      FROM purchase_orders po
      JOIN items i ON i.id = po.item_id
      LEFT JOIN suppliers s ON s.id = po.supplier_id
      LEFT JOIN users u ON u.id = po.created_by
      ORDER BY po.created_at DESC
    `;
    return NextResponse.json({ pos: rows });
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { item_id, supplier_id, quantity, unit_cost, notes, user_id } = await req.json();
    if (!item_id || !quantity) return NextResponse.json({ error: 'Item and quantity required' }, { status: 400 });
    const poNum = 'PO-' + Math.floor(10000 + Math.random() * 89999);
    const [row] = await sql`
      INSERT INTO purchase_orders (po_number, item_id, supplier_id, quantity, unit_cost, total_cost, status, created_by, notes)
      VALUES (${poNum}, ${item_id}, ${supplier_id || null}, ${quantity}, ${unit_cost || 0}, ${quantity * (unit_cost || 0)}, 'pending', ${user_id || null}, ${notes || null})
      RETURNING *
    `;
    await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${user_id || null}, 'create_po', 'purchase_order', ${row.id}, ${'Created ' + poNum})`;
    return NextResponse.json({ po: row });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
