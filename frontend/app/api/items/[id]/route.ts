import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireSession, requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireSession(req);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { id } = await params;
    const [item] = await sql`
      SELECT i.*, c.name AS category_name, s.name AS supplier_name, s.contact_person, s.phone AS supplier_phone, s.email AS supplier_email
      FROM items i
      LEFT JOIN categories c ON c.id = i.category_id
      LEFT JOIN suppliers s ON s.id = i.supplier_id
      WHERE i.id = ${parseInt(id)}
    `;
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const transactions = await sql`
      SELECT t.*, p.code AS project_code, p.name AS project_name, u.name AS user_name, s.name AS supplier_name
      FROM transactions t
      LEFT JOIN projects p ON p.id = t.project_id
      LEFT JOIN users u ON u.id = t.user_id
      LEFT JOIN suppliers s ON s.id = t.supplier_id
      WHERE t.item_id = ${parseInt(id)}
      ORDER BY t.created_at DESC LIMIT 50
    `;

    return NextResponse.json({ item, transactions });
  } catch (err) {
    console.error('Item GET error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireRole(req, ['admin', 'manager', 'storekeeper']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { id } = await params;
    const body = await req.json();
    const {
      code, name, description, category_id, supplier_id,
      unit, unit_cost, reorder_point, reorder_qty,
      location, abc_class,
    } = body;

    const [row] = await sql`
      UPDATE items SET
        code = ${code}, name = ${name}, description = ${description || null},
        category_id = ${category_id || null}, supplier_id = ${supplier_id || null},
        unit = ${unit}, unit_cost = ${unit_cost || 0},
        reorder_point = ${reorder_point || 0}, reorder_qty = ${reorder_qty || 0},
        location = ${location || null}, abc_class = ${abc_class || 'C'},
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${parseInt(id)}
      RETURNING *
    `;

    await sql`
      INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
      VALUES (${auth.session.id}, 'update_item', 'item', ${row.id}, ${'Updated item ' + row.code})
    `;

    return NextResponse.json({ item: row });
  } catch (err) {
    console.error('Item PATCH error:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireRole(req, ['admin', 'manager', 'storekeeper']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { id } = await params;
    const [item] = await sql`SELECT * FROM items WHERE id = ${parseInt(id)}`;
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Check if there are transactions referencing this item
    const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM transactions WHERE item_id = ${parseInt(id)}`;
    if (n > 0) {
      return NextResponse.json({ error: `Cannot delete — ${n} transactions reference this item. Archive instead.` }, { status: 400 });
    }

    await sql`DELETE FROM items WHERE id = ${parseInt(id)}`;
    await sql`
      INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
      VALUES (${auth.session.id}, 'delete_item', 'item', ${parseInt(id)}, ${'Deleted item ' + item.code})
    `;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Item DELETE error:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
