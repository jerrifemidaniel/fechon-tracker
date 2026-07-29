import { randomBytes, scryptSync, timingSafeEqual, createHmac } from 'crypto';
import type { Role } from './db';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

/** Hashes a password with scrypt. Format is self-describing so cost params can change later without breaking old hashes. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

/**
 * Verifies a password against a stored value. Supports the legacy plaintext
 * rows seeded by db/init_db.py so existing accounts keep working — `legacy`
 * is true when the match came from a plaintext comparison, so the caller can
 * transparently upgrade the stored value to a proper hash.
 */
export function verifyPassword(password: string, stored: string): { valid: boolean; legacy: boolean } {
  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length !== 6) return { valid: false, legacy: false };
    const [, nStr, rStr, pStr, saltHex, hashHex] = parts;
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const actual = scryptSync(password, salt, expected.length, {
      N: Number(nStr),
      r: Number(rStr),
      p: Number(pStr),
    });
    const valid = actual.length === expected.length && timingSafeEqual(actual, expected);
    return { valid, legacy: false };
  }

  // Legacy plaintext row (from seed data / pre-hashing accounts).
  const a = Buffer.from(password);
  const b = Buffer.from(stored);
  const valid = a.length === b.length && timingSafeEqual(a, b);
  return { valid, legacy: true };
}

export interface SessionPayload {
  id: number;
  name: string;
  email: string;
  role: Role;
  department: string | null;
}

interface SignedPayload extends SessionPayload {
  iat: number;
  exp: number;
}

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours
export const SESSION_COOKIE_NAME = 'fechon_session';

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error('SESSION_SECRET is not set — required to sign session tokens');
  }
  return secret;
}

function base64url(input: Buffer): string {
  return input.toString('base64url');
}

/** Signs a session payload into a compact, tamper-proof token: base64url(json) + "." + hmac-sha256. */
export function signSession(payload: SessionPayload, maxAgeSeconds = SESSION_MAX_AGE_SECONDS): string {
  const now = Math.floor(Date.now() / 1000);
  const signed: SignedPayload = { ...payload, iat: now, exp: now + maxAgeSeconds };
  const encoded = base64url(Buffer.from(JSON.stringify(signed)));
  const signature = createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

/** Verifies a session token's signature and expiry, returning the payload if valid. */
export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const dot = token.lastIndexOf('.');
  if (dot === -1) return null;
  const encoded = token.slice(0, dot);
  const signature = token.slice(dot + 1);

  const expected = createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) return null;

  let parsed: SignedPayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null;

  const { id, name, email, role, department } = parsed;
  return { id, name, email, role, department };
}

export function sessionCookieHeader(token: string, maxAgeSeconds = SESSION_MAX_AGE_SECONDS): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function clearSessionCookieHeader(): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

export function getSessionFromRequest(req: Request): SessionPayload | null {
  const token = readCookie(req, SESSION_COOKIE_NAME);
  return verifySessionToken(token);
}

export interface AuthError {
  status: 401 | 403;
  message: string;
}

// Framework-agnostic on purpose (no `next/server` import) so this logic can be unit-tested
// with a plain `node --test` run, without needing Next's own module resolution/bundler.
type AuthResult = { session: SessionPayload; error?: undefined } | { session?: undefined; error: AuthError };

/** Guard for API routes: verifies a valid session cookie is present. */
export function requireSession(req: Request): AuthResult {
  const session = getSessionFromRequest(req);
  if (!session) {
    return { error: { status: 401, message: 'Not authenticated' } };
  }
  return { session };
}

/** Guard for API routes: verifies a valid session cookie AND that the role is allowed. */
export function requireRole(req: Request, roles: Role[]): AuthResult {
  const result = requireSession(req);
  if (result.error) return result;
  if (!roles.includes(result.session.role)) {
    return { error: { status: 403, message: 'Forbidden — insufficient permissions' } };
  }
  return result;
}
