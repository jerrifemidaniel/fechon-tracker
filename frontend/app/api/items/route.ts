import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireSession, requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireSession(req);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q') || '';
    const filter = searchParams.get('filter') || '';
    const categoryId = searchParams.get('category') || '';

    let rows;
    if (filter === 'low') {
      rows = await sql`
        SELECT i.*, c.name AS category_name, s.name AS supplier_name
        FROM items i
        LEFT JOIN categories c ON c.id = i.category_id
        LEFT JOIN suppliers s ON s.id = i.supplier_id
        WHERE i.current_stock <= i.reorder_point
        AND (i.name ILIKE ${'%' + q + '%'} OR i.code ILIKE ${'%' + q + '%'})
        ORDER BY (i.current_stock / NULLIF(i.reorder_point, 0)) ASC
      `;
    } else if (filter === 'out') {
      rows = await sql`
        SELECT i.*, c.name AS category_name, s.name AS supplier_name
        FROM items i
        LEFT JOIN categories c ON c.id = i.category_id
        LEFT JOIN suppliers s ON s.id = i.supplier_id
        WHERE i.current_stock <= 0
        AND (i.name ILIKE ${'%' + q + '%'} OR i.code ILIKE ${'%' + q + '%'})
        ORDER BY i.code ASC
      `;
    } else if (categoryId) {
      rows = await sql`
        SELECT i.*, c.name AS category_name, s.name AS supplier_name
        FROM items i
        LEFT JOIN categories c ON c.id = i.category_id
        LEFT JOIN suppliers s ON s.id = i.supplier_id
        WHERE i.category_id = ${parseInt(categoryId)}
        AND (i.name ILIKE ${'%' + q + '%'} OR i.code ILIKE ${'%' + q + '%'})
        ORDER BY i.code ASC
      `;
    } else {
      rows = await sql`
        SELECT i.*, c.name AS category_name, s.name AS supplier_name
        FROM items i
        LEFT JOIN categories c ON c.id = i.category_id
        LEFT JOIN suppliers s ON s.id = i.supplier_id
        WHERE (i.name ILIKE ${'%' + q + '%'} OR i.code ILIKE ${'%' + q + '%'} OR i.description ILIKE ${'%' + q + '%'})
        ORDER BY i.code ASC
      `;
    }

    return NextResponse.json({ items: rows });
  } catch (err) {
    console.error('Items GET error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = requireRole(req, ['admin', 'manager', 'storekeeper']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const body = await req.json();
    const {
      code, name, description, category_id, supplier_id,
      unit, unit_cost, current_stock, reorder_point, reorder_qty,
      location, abc_class,
    } = body;

    if (!code || !name || !unit) {
      return NextResponse.json({ error: 'Code, name, and unit are required' }, { status: 400 });
    }

    const [row] = await sql`
      INSERT INTO items (code, name, description, category_id, supplier_id, unit, unit_cost, current_stock, reorder_point, reorder_qty, location, abc_class)
      VALUES (${code}, ${name}, ${description || null}, ${category_id || null}, ${supplier_id || null}, ${unit},
              ${unit_cost || 0}, ${current_stock || 0}, ${reorder_point || 0}, ${reorder_qty || 0}, ${location || null}, ${abc_class || 'C'})
      RETURNING *
    `;

    await sql`
      INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
      VALUES (${auth.session.id}, 'create_item', 'item', ${row.id}, ${'Created item ' + code + ' — ' + name})
    `;

    return NextResponse.json({ item: row });
  } catch (err) {
    console.error('Items POST error:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
