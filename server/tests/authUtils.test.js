import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {
  createAccessToken,
  createRefreshToken,
  hashRefreshToken,
  refreshTokenMatches,
  secretsMatch,
  verifyRefreshToken,
} from '../utils/auth.js';
import { canManageTarget, isBootstrapAdmin } from '../utils/adminAuthorization.js';
import { adminMiddleware } from '../middleware/adminMiddleware.js';
import { createCorsOptions } from '../config/cors.js';

process.env.JWT_SECRET = 'test-access-secret-for-mollavision';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-mollavision';
process.env.ADMIN_EMAIL = 'owner@example.test';

test('access and refresh tokens have distinct types and configured lifetimes', () => {
  const access = jwt.verify(createAccessToken('user-id', 'student'), process.env.JWT_SECRET);
  const refresh = verifyRefreshToken(createRefreshToken('user-id'));

  assert.equal(access.tokenType, 'access');
  assert.equal(access.role, 'student');
  assert.ok(access.exp - access.iat <= 15 * 60);
  assert.equal(refresh.tokenType, 'refresh');
  assert.ok(refresh.exp - refresh.iat <= 7 * 24 * 60 * 60);
});

test('refresh-token hashes match only their original token', () => {
  const firstToken = createRefreshToken('user-id');
  const rotatedToken = createRefreshToken('user-id');
  const storedHash = hashRefreshToken(firstToken);

  assert.equal(refreshTokenMatches(firstToken, storedHash), true);
  assert.equal(refreshTokenMatches(rotatedToken, storedHash), false);
  assert.equal(refreshTokenMatches(firstToken, null), false);
});

test('administrator invitations require an exact configured code', () => {
  assert.equal(secretsMatch('valid-invitation-code', 'valid-invitation-code'), true);
  assert.equal(secretsMatch('invalid-invitation-code', 'valid-invitation-code'), false);
  assert.equal(secretsMatch('valid-invitation-code', undefined), false);
});

test('only the configured primary administrator can manage other administrators', () => {
  const primary = { email: 'OWNER@example.test', role: 'admin' };
  const otherAdmin = { email: 'admin@example.test', role: 'admin' };
  const user = { email: 'user@example.test', role: 'student' };

  assert.equal(isBootstrapAdmin(primary), true);
  assert.equal(canManageTarget(otherAdmin, user), true);
  assert.equal(canManageTarget(otherAdmin, primary), false);
  assert.equal(canManageTarget(primary, otherAdmin), true);
});

test('admin middleware rejects user accounts and allows administrator accounts', () => {
  let nextCalled = false;
  const userResponse = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
  };
  adminMiddleware({ user: { role: 'student' } }, userResponse, () => { nextCalled = true; });
  assert.equal(userResponse.statusCode, 403);
  assert.equal(nextCalled, false);

  adminMiddleware({ user: { role: 'admin' } }, {}, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});

test('CORS permits the configured Vercel origin with credentials and rejects unknown origins', async () => {
  const options = createCorsOptions({
    CORS_ORIGIN: 'https://staging.example.test/',
    CLIENT_URLS: 'https://molla-vision.vercel.app/,http://localhost:3000',
  });
  const checkOrigin = (origin) => new Promise((resolve, reject) => {
    options.origin(origin, (error, allowed) => error ? reject(error) : resolve(allowed));
  });

  assert.equal(options.credentials, true);
  assert.equal(await checkOrigin('https://molla-vision.vercel.app'), 'https://molla-vision.vercel.app');
  assert.equal(await checkOrigin('https://staging.example.test'), 'https://staging.example.test');
  assert.equal(await checkOrigin('http://localhost:3001'), 'http://localhost:3001');
  assert.equal(await checkOrigin('https://untrusted.example'), false);
});
