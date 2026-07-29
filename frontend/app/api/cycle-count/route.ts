import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = requireRole(req, ['admin', 'manager', 'storekeeper']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const { item_id, counted_qty, notes } = await req.json();
    const [item] = await sql`SELECT * FROM items WHERE id = ${item_id}`;
    if (!item) return NextResponse.json({ error: 'Item not found' }, { status: 404 });

    const variance = Number(counted_qty) - Number(item.current_stock);

    if (variance !== 0) {
      const ref = 'CYCLE-' + Date.now().toString().slice(-7);
      await sql`
        INSERT INTO transactions (item_id, type, quantity, user_id, reference, notes, status)
        VALUES (${item_id}, 'adjustment', ${Math.abs(variance)}, ${auth.session.id}, ${ref},
                ${'Cycle count adjustment. Variance: ' + (variance > 0 ? '+' : '') + variance + (notes ? ' — ' + notes : '')}, 'completed')
      `;
      await sql`UPDATE items SET current_stock = ${counted_qty}, updated_at = CURRENT_TIMESTAMP WHERE id = ${item_id}`;
    }

    await sql`
      INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
      VALUES (${auth.session.id}, 'cycle_count', 'item', ${item_id},
              ${'Cycle count for ' + item.code + ': system=' + item.current_stock + ', physical=' + counted_qty + ', variance=' + variance})
    `;

    return NextResponse.json({ ok: true, variance });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
