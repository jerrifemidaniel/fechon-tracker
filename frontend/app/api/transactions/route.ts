import { NextResponse } from 'next/server';
import { sql, generatePoNumber } from '@/lib/db';
import { requireSession, requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireSession(req);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const limit = parseInt(searchParams.get('limit') || '50');

    let rows;
    if (type === 'stock_in') {
      rows = await sql`
        SELECT t.*, i.code AS item_code, i.name AS item_name, i.unit,
               p.code AS project_code, s.name AS supplier_name, u.name AS user_name
        FROM transactions t
        JOIN items i ON i.id = t.item_id
        LEFT JOIN projects p ON p.id = t.project_id
        LEFT JOIN suppliers s ON s.id = t.supplier_id
        LEFT JOIN users u ON u.id = t.user_id
        WHERE t.type = 'stock_in'
        ORDER BY t.created_at DESC LIMIT ${limit}
      `;
    } else if (type === 'stock_out') {
      rows = await sql`
        SELECT t.*, i.code AS item_code, i.name AS item_name, i.unit,
               p.code AS project_code, p.name AS project_name, s.name AS supplier_name, u.name AS user_name
        FROM transactions t
        JOIN items i ON i.id = t.item_id
        LEFT JOIN projects p ON p.id = t.project_id
        LEFT JOIN suppliers s ON s.id = t.supplier_id
        LEFT JOIN users u ON u.id = t.user_id
        WHERE t.type = 'stock_out'
        ORDER BY t.created_at DESC LIMIT ${limit}
      `;
    } else {
      rows = await sql`
        SELECT t.*, i.code AS item_code, i.name AS item_name, i.unit,
               p.code AS project_code, p.name AS project_name, s.name AS supplier_name, u.name AS user_name
        FROM transactions t
        JOIN items i ON i.id = t.item_id
        LEFT JOIN projects p ON p.id = t.project_id
        LEFT JOIN suppliers s ON s.id = t.supplier_id
        LEFT JOIN users u ON u.id = t.user_id
        ORDER BY t.created_at DESC LIMIT ${limit}
      `;
    }
    return NextResponse.json({ transactions: rows });
  } catch (err) {
    console.error('Tx GET error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = requireRole(req, ['admin', 'manager', 'storekeeper']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  const userId = auth.session.id;
  try {
    const body = await req.json();
    const { item_id, type, quantity, project_id, supplier_id, reference, notes, unit_cost } = body;

    if (!item_id || !type || !quantity || Number(quantity) <= 0) {
      return NextResponse.json({ error: 'Item, type, and positive quantity are required' }, { status: 400 });
    }

    if (!['stock_in', 'stock_out', 'adjustment'].includes(type)) {
      return NextResponse.json({ error: 'Invalid transaction type' }, { status: 400 });
    }

    if (type === 'stock_out' && !project_id) {
      return NextResponse.json({ error: 'Project is required for stock issuance' }, { status: 400 });
    }

    // Stock-out must check-and-deduct atomically in a single statement, otherwise two
    // concurrent issuances for the same item can both pass a separate "enough stock?"
    // check and drive current_stock negative. Postgres row-level locking on the UPDATE
    // makes this the actual gate; a second SELECT below is only used to word the error.
    interface ItemRow { current_stock: number; name: string; unit: string; code: string }
    let updatedItem: ItemRow | undefined;
    if (type === 'stock_out') {
      const [updated] = (await sql`
        UPDATE items SET current_stock = current_stock - ${quantity}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ${item_id} AND current_stock >= ${quantity}
        RETURNING current_stock, name, unit, code
      `) as ItemRow[];
      if (!updated) {
        const [it] = (await sql`SELECT current_stock, name, unit FROM items WHERE id = ${item_id}`) as ItemRow[];
        if (!it) return NextResponse.json({ error: 'Item not found' }, { status: 404 });
        return NextResponse.json({ error: `Insufficient stock — only ${it.current_stock} ${it.unit} of ${it.name} available` }, { status: 400 });
      }
      updatedItem = updated;
    } else if (type === 'stock_in') {
      const [updated] = (await sql`
        UPDATE items SET current_stock = current_stock + ${quantity}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ${item_id}
        RETURNING current_stock, name, unit, code
      `) as ItemRow[];
      if (!updated) return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      updatedItem = updated;
    } else {
      const [it] = (await sql`SELECT current_stock, name, unit, code FROM items WHERE id = ${item_id}`) as ItemRow[];
      if (!it) return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      updatedItem = it;
    }

    const refValue = reference || `${type === 'stock_in' ? 'GRN' : 'SIN'}-${Date.now().toString().slice(-7)}`;

    const [tx] = await sql`
      INSERT INTO transactions (item_id, type, quantity, unit_cost, project_id, supplier_id, user_id, reference, notes, status)
      VALUES (${item_id}, ${type}, ${quantity}, ${unit_cost || null},
              ${project_id || null}, ${supplier_id || null}, ${userId},
              ${refValue}, ${notes || null}, 'completed')
      RETURNING *
    `;

    await sql`
      INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
      VALUES (${userId}, ${'create_' + type}, 'transaction', ${tx.id},
              ${`${type === 'stock_in' ? 'Received' : type === 'stock_out' ? 'Issued' : 'Adjusted'} ${quantity} of ${updatedItem.code} — ${updatedItem.name}`})
    `;

    // Auto-generate PO if stock falls below reorder point
    if (type === 'stock_out') {
      const [it] = await sql`SELECT id, supplier_id, reorder_point, reorder_qty, unit_cost, current_stock FROM items WHERE id = ${item_id}`;
      if (Number(it.current_stock) <= Number(it.reorder_point) && it.supplier_id) {
        // Check if PO already pending
        const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM purchase_orders WHERE item_id = ${item_id} AND status = 'pending'`;
        if (n === 0) {
          const poNum = await generatePoNumber();
          await sql`
            INSERT INTO purchase_orders (po_number, item_id, supplier_id, quantity, unit_cost, total_cost, status, created_by, notes)
            VALUES (${poNum}, ${item_id}, ${it.supplier_id}, ${it.reorder_qty}, ${it.unit_cost},
                    ${Number(it.reorder_qty) * Number(it.unit_cost)}, 'pending', ${userId},
                    ${'Auto-generated — stock dropped to ' + it.current_stock})
          `;
        }
      }
    }

    return NextResponse.json({ transaction: tx });
  } catch (err) {
    console.error('Tx POST error:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
