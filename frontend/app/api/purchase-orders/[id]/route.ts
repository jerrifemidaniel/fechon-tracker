import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireRole, type SessionPayload } from '@/lib/auth';
import type { Role } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Approving/cancelling a PO is a budget decision (admin/manager only); receiving goods
// is a warehouse action, same roles allowed to do stock-in elsewhere in the system.
const ACTION_ROLES: Record<string, Role[]> = {
  approve: ['admin', 'manager'],
  cancel: ['admin', 'manager'],
  receive: ['admin', 'manager', 'storekeeper'],
};

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { action } = await req.json();

    const allowedRoles = ACTION_ROLES[action];
    if (!allowedRoles) return NextResponse.json({ error: 'Invalid action' }, { status: 400 });

    const auth = requireRole(req, allowedRoles);
    if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
    const session: SessionPayload = auth.session;

    const [po] = await sql`SELECT * FROM purchase_orders WHERE id = ${parseInt(id)}`;
    if (!po) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (action === 'approve') {
      await sql`UPDATE purchase_orders SET status = 'approved' WHERE id = ${parseInt(id)}`;
      await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${session.id}, 'approve_po', 'purchase_order', ${parseInt(id)}, ${'Approved ' + po.po_number})`;
    } else if (action === 'receive') {
      await sql`UPDATE purchase_orders SET status = 'received', received_at = CURRENT_TIMESTAMP WHERE id = ${parseInt(id)}`;
      // Create stock-in transaction
      const ref = 'GRN-PO-' + po.po_number;
      await sql`
        INSERT INTO transactions (item_id, type, quantity, unit_cost, supplier_id, user_id, reference, notes, status)
        VALUES (${po.item_id}, 'stock_in', ${po.quantity}, ${po.unit_cost}, ${po.supplier_id}, ${session.id}, ${ref}, ${'Received via ' + po.po_number}, 'completed')
      `;
      await sql`UPDATE items SET current_stock = current_stock + ${po.quantity} WHERE id = ${po.item_id}`;
      await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${session.id}, 'receive_po', 'purchase_order', ${parseInt(id)}, ${'Received goods for ' + po.po_number})`;
    } else if (action === 'cancel') {
      await sql`UPDATE purchase_orders SET status = 'cancelled' WHERE id = ${parseInt(id)}`;
      await sql`INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (${session.id}, 'cancel_po', 'purchase_order', ${parseInt(id)}, ${'Cancelled ' + po.po_number})`;
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
