import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { action, user_id } = await req.json();

    const [po] = await sql`SELECT * FROM purchase_orders WHERE id = ${parseInt(id)}`;
    if (!po) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (action === 'approve') {
      await sql`UPDATE purchase_orders SET status = 'approved' WHERE id = ${parseInt(id)}`;
      await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${user_id || null}, 'approve_po', 'purchase_order', ${parseInt(id)}, ${'Approved ' + po.po_number})`;
    } else if (action === 'receive') {
      await sql`UPDATE purchase_orders SET status = 'received', received_at = CURRENT_TIMESTAMP WHERE id = ${parseInt(id)}`;
      // Create stock-in transaction
      const ref = 'GRN-PO-' + po.po_number;
      await sql`
        INSERT INTO transactions (item_id, type, quantity, unit_cost, supplier_id, user_id, reference, notes, status)
        VALUES (${po.item_id}, 'stock_in', ${po.quantity}, ${po.unit_cost}, ${po.supplier_id}, ${user_id || null}, ${ref}, ${'Received via ' + po.po_number}, 'completed')
      `;
      await sql`UPDATE items SET current_stock = current_stock + ${po.quantity} WHERE id = ${po.item_id}`;
      await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${user_id || null}, 'receive_po', 'purchase_order', ${parseInt(id)}, ${'Received goods for ' + po.po_number})`;
    } else if (action === 'cancel') {
      await sql`UPDATE purchase_orders SET status = 'cancelled' WHERE id = ${parseInt(id)}`;
      await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${user_id || null}, 'cancel_po', 'purchase_order', ${parseInt(id)}, ${'Cancelled ' + po.po_number})`;
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
