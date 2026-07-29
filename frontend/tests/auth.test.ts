import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SESSION_SECRET = 'test-secret-for-unit-tests-only';

import {
  hashPassword,
  verifyPassword,
  signSession,
  verifySessionToken,
  getSessionFromRequest,
  requireSession,
  requireRole,
  type SessionPayload,
} from '../lib/auth.ts';

const samplePayload: SessionPayload = {
  id: 1,
  name: 'Test User',
  email: 'test@fechon.com',
  role: 'storekeeper',
  department: 'Warehouse',
};

test('hashPassword produces a self-describing hash, never the raw password', () => {
  const hash = hashPassword('correct-horse-battery-staple');
  assert.ok(hash.startsWith('scrypt$'));
  assert.notEqual(hash, 'correct-horse-battery-staple');
});

test('verifyPassword accepts the correct password against a scrypt hash', () => {
  const hash = hashPassword('store123');
  const { valid, legacy } = verifyPassword('store123', hash);
  assert.equal(valid, true);
  assert.equal(legacy, false);
});

test('verifyPassword rejects a wrong password against a scrypt hash', () => {
  const hash = hashPassword('store123');
  const { valid } = verifyPassword('wrong-password', hash);
  assert.equal(valid, false);
});

test('verifyPassword still accepts legacy plaintext rows and flags them for migration', () => {
  const { valid, legacy } = verifyPassword('admin123', 'admin123');
  assert.equal(valid, true);
  assert.equal(legacy, true);
});

test('verifyPassword rejects a wrong password against a legacy plaintext row', () => {
  const { valid } = verifyPassword('wrong', 'admin123');
  assert.equal(valid, false);
});

test('signSession + verifySessionToken round-trips the payload', () => {
  const token = signSession(samplePayload);
  const verified = verifySessionToken(token);
  assert.deepEqual(verified, samplePayload);
});

test('verifySessionToken rejects a tampered payload', () => {
  const token = signSession(samplePayload);
  const [encoded, signature] = token.split('.');
  const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  decoded.role = 'admin'; // attempt to escalate privileges by editing the payload
  const tampered = Buffer.from(JSON.stringify(decoded)).toString('base64url') + '.' + signature;
  assert.equal(verifySessionToken(tampered), null);
});

test('verifySessionToken rejects a token signed with a different secret', () => {
  const token = signSession(samplePayload);
  process.env.SESSION_SECRET = 'a-different-secret';
  try {
    assert.equal(verifySessionToken(token), null);
  } finally {
    process.env.SESSION_SECRET = 'test-secret-for-unit-tests-only';
  }
});

test('verifySessionToken rejects an expired token', () => {
  const token = signSession(samplePayload, -10); // already expired
  assert.equal(verifySessionToken(token), null);
});

test('verifySessionToken rejects garbage input', () => {
  assert.equal(verifySessionToken(null), null);
  assert.equal(verifySessionToken(''), null);
  assert.equal(verifySessionToken('not-a-real-token'), null);
});

test('getSessionFromRequest reads a valid session from the cookie header', () => {
  const token = signSession(samplePayload);
  const req = new Request('https://example.com/api/items', {
    headers: { cookie: `fechon_session=${token}; other=1` },
  });
  assert.deepEqual(getSessionFromRequest(req), samplePayload);
});

test('getSessionFromRequest returns null when there is no cookie', () => {
  const req = new Request('https://example.com/api/items');
  assert.equal(getSessionFromRequest(req), null);
});

test('requireSession rejects unauthenticated requests with 401', () => {
  const req = new Request('https://example.com/api/users');
  const result = requireSession(req);
  assert.ok(result.error);
  assert.equal(result.error.status, 401);
});

test('requireSession accepts a request with a valid cookie', () => {
  const token = signSession(samplePayload);
  const req = new Request('https://example.com/api/users', { headers: { cookie: `fechon_session=${token}` } });
  const result = requireSession(req);
  assert.deepEqual(result.session, samplePayload);
});

test('requireRole rejects a role that is not in the allow-list with 403 (broken-access-control regression check)', () => {
  // This is the exact bug that was fixed: a storekeeper session must not be able
  // to hit an admin-only endpoint like POST /api/users just by calling the API directly.
  const token = signSession(samplePayload); // role: storekeeper
  const req = new Request('https://example.com/api/users', { method: 'POST', headers: { cookie: `fechon_session=${token}` } });
  const result = requireRole(req, ['admin']);
  assert.ok(result.error);
  assert.equal(result.error.status, 403);
});

test('requireRole allows a role that is in the allow-list', () => {
  const adminPayload: SessionPayload = { ...samplePayload, role: 'admin' };
  const token = signSession(adminPayload);
  const req = new Request('https://example.com/api/users', { method: 'POST', headers: { cookie: `fechon_session=${token}` } });
  const result = requireRole(req, ['admin']);
  assert.deepEqual(result.session, adminPayload);
});
