import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireSession(req);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const categories = await sql`SELECT id, name FROM categories ORDER BY name`;
    const suppliers = await sql`SELECT id, name FROM suppliers ORDER BY name`;
    const projects = await sql`SELECT id, code, name, status FROM projects ORDER BY status, code`;
    const items = await sql`SELECT id, code, name, unit, current_stock, unit_cost FROM items ORDER BY code`;
    return NextResponse.json({ categories, suppliers, projects, items });
  } catch (err) {
    console.error('Lookups error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
