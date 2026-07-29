import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set');
}

export const sql = neon(process.env.DATABASE_URL);

/** Generates a PO number, retrying on the rare collision instead of trusting a single random draw. */
export async function generatePoNumber(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = 'PO-' + Math.floor(10000 + Math.random() * 89999);
    const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM purchase_orders WHERE po_number = ${candidate}`;
    if (n === 0) return candidate;
  }
  // Extremely unlikely fallback: timestamp-suffixed, effectively unique.
  return 'PO-' + Date.now().toString().slice(-9);
}

export type Role = 'admin' | 'manager' | 'storekeeper' | 'procurement' | 'viewer';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  department: string | null;
  phone: string | null;
}

export interface Item {
  id: number;
  code: string;
  name: string;
  description: string | null;
  category_id: number | null;
  category_name?: string;
  supplier_id: number | null;
  supplier_name?: string;
  unit: string;
  unit_cost: number;
  current_stock: number;
  reorder_point: number;
  reorder_qty: number;
  location: string | null;
  abc_class: 'A' | 'B' | 'C';
}

export interface Project {
  id: number;
  code: string;
  name: string;
  client: string | null;
  location: string | null;
  manager: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  budget: number | null;
}

export interface Supplier {
  id: number;
  name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  rating: number | null;
}

export interface Transaction {
  id: number;
  item_id: number;
  item_name?: string;
  item_code?: string;
  type: 'stock_in' | 'stock_out' | 'adjustment';
  quantity: number;
  unit_cost: number | null;
  project_id: number | null;
  project_name?: string;
  supplier_id: number | null;
  supplier_name?: string;
  user_id: number | null;
  user_name?: string;
  reference: string | null;
  notes: string | null;
  status: string;
  created_at: string;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  item_id: number;
  item_name?: string;
  supplier_id: number | null;
  supplier_name?: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  status: string;
  notes: string | null;
  created_at: string;
}
