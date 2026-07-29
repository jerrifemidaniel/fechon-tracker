import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { hashPassword, verifyPassword, signSession, sessionCookieHeader } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, name, email, role, department, password FROM users
      WHERE email = ${email}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const row = rows[0];
    const { valid, legacy } = verifyPassword(password, row.password);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    // Transparently upgrade legacy plaintext rows (e.g. seed data) to a proper hash on first successful login.
    if (legacy) {
      await sql`UPDATE users SET password = ${hashPassword(password)} WHERE id = ${row.id}`;
    }

    const user = { id: row.id, name: row.name, email: row.email, role: row.role, department: row.department };

    await sql`
      INSERT INTO audit_logs (user_id, action, entity, details)
      VALUES (${user.id}, 'login', 'user', ${user.name + ' logged in'})
    `;

    const token = signSession(user);
    const res = NextResponse.json({ user });
    res.headers.set('Set-Cookie', sessionCookieHeader(token));
    return res;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
