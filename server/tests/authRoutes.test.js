import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import User from '../models/User.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import authRoutes from '../routes/authRoutes.js';
import { createCorsOptions } from '../config/cors.js';

process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'test-access-secret-for-auth-routes';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-auth-routes';
process.env.ADMIN_EMAIL = 'owner@example.test';
process.env.ADMIN_INVITATION_CODE = 'test-admin-invitation-code';
process.env.CLIENT_URLS = 'https://molla-vision.vercel.app/,http://localhost:5000';

test('JWT registration, role authorization, login, refresh, logout, and protected session work', async (context) => {
  const users = new Map();
  let nextId = 1;
  const originalMethods = {
    exists: User.exists,
    create: User.create,
    findOne: User.findOne,
    findById: User.findById,
    findOneAndUpdate: User.findOneAndUpdate,
    updateOne: User.updateOne,
  };

  const makeUser = (data) => {
    const user = {
      ...data,
      _id: String(nextId++).padStart(24, '0'),
      status: 'active',
      isPremium: false,
      enrolledCourses: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      async save() {
        this.updatedAt = new Date();
        users.set(this.email, this);
        return this;
      },
    };
    users.set(user.email, user);
    return user;
  };

  User.exists = async ({ email }) => users.has(email);
  User.create = async (data) => {
    if (users.has(data.email)) {
      const error = new Error('Duplicate email');
      error.code = 11000;
      throw error;
    }
    return makeUser(data);
  };
  User.findOne = (query) => ({
    select: async () => users.get(query.email) || null,
  });
  User.findById = (id) => ({
    select: async () => [...users.values()].find((user) => user._id === String(id)) || null,
    then(resolve, reject) {
      return Promise.resolve([...users.values()].find((user) => user._id === String(id)) || null).then(resolve, reject);
    },
  });
  User.findOneAndUpdate = async (filter, update) => {
    const user = [...users.values()].find((candidate) => (
      candidate._id === String(filter._id) && candidate.refreshTokenHash === filter.refreshTokenHash
    ));
    if (!user) return null;
    Object.assign(user, update.$set);
    return user;
  };
  User.updateOne = async (filter, update) => {
    const user = [...users.values()].find((candidate) => (
      candidate._id === String(filter._id) && candidate.refreshTokenHash === filter.refreshTokenHash
    ));
    if (user) Object.assign(user, update.$set);
    return { modifiedCount: user ? 1 : 0 };
  };

  const app = express();
  app.use(cors(createCorsOptions()));
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', authRoutes);
  app.get('/protected', authMiddleware, (req, res) => res.json({ userId: req.user._id }));
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  context.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    Object.assign(User, originalMethods);
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const request = (path, options = {}) => fetch(`${baseUrl}${path}`, options);
  const cookiesFrom = (response) => {
    const setCookies = response.headers.getSetCookie
      ? response.headers.getSetCookie()
      : (response.headers.get('set-cookie') || '').split(/, (?=[^;,]+=)/);
    return setCookies.map((cookie) => cookie.split(';', 1)[0]);
  };
  const options = (method, body, cookies = []) => ({
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookies.length ? { Cookie: cookies.join('; ') } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const rejectedAdmin = await request('/api/auth/register', options('POST', {
    name: 'Untrusted Admin',
    email: 'untrusted@example.test',
    password: 'a-safe-test-password',
    confirmPassword: 'a-safe-test-password',
    role: 'admin',
  }));
  assert.equal(rejectedAdmin.status, 403);
  assert.equal(users.has('untrusted@example.test'), false);
  const invalidInvitation = await request('/api/auth/register', options('POST', {
    name: 'Untrusted Admin',
    email: 'untrusted@example.test',
    password: 'a-safe-test-password',
    confirmPassword: 'a-safe-test-password',
    role: 'admin',
    invitationCode: 'not-the-configured-code',
  }));
  assert.equal(invalidInvitation.status, 403);

  const registered = await request('/api/auth/register', options('POST', {
    name: 'Test Learner',
    email: 'learner@example.test',
    password: 'a-safe-test-password',
    confirmPassword: 'a-safe-test-password',
    role: 'student',
  }));
  assert.equal(registered.status, 201);
  const registrationData = await registered.json();
  assert.equal(registrationData.user.role, 'student');
  assert.equal(registrationData.user.id, users.get('learner@example.test')._id);
  assert.ok(registrationData.user.createdAt);
  assert.equal('passwordHash' in registrationData.user, false);
  const registrationCookies = cookiesFrom(registered);
  assert.equal(registrationCookies.length, 2);
  for (const cookie of registered.headers.getSetCookie()) {
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /Secure/i);
    assert.match(cookie, /SameSite=Lax/i);
  }

  const persistedUser = users.get('learner@example.test');
  assert.notEqual(persistedUser.passwordHash, 'a-safe-test-password');
  assert.equal(await bcrypt.compare('a-safe-test-password', persistedUser.passwordHash), true);

  const currentUser = await request('/api/auth/me', options('GET', null, registrationCookies));
  assert.equal(currentUser.status, 200);
  assert.equal((await currentUser.json()).user.email, 'learner@example.test');

  const protectedResponse = await request('/protected', options('GET', null, registrationCookies));
  assert.equal(protectedResponse.status, 200);

  const refreshResponse = await request('/api/auth/refresh', options('POST', {}, registrationCookies));
  assert.equal(refreshResponse.status, 200);
  const rotatedCookies = cookiesFrom(refreshResponse);
  assert.equal(rotatedCookies.length, 2);
  const staleRefresh = await request('/api/auth/refresh', options('POST', {}, [registrationCookies[1]]));
  assert.equal(staleRefresh.status, 401);

  const loggedOut = await request('/api/auth/logout', options('POST', {}, rotatedCookies));
  assert.equal(loggedOut.status, 200);
  assert.ok(loggedOut.headers.getSetCookie().every((cookie) => /Expires=/i.test(cookie)));
  const refreshAfterLogout = await request('/api/auth/refresh', options('POST', {}, rotatedCookies));
  assert.equal(refreshAfterLogout.status, 401);

  const login = await request('/api/auth/login', options('POST', {
    email: 'learner@example.test',
    password: 'a-safe-test-password',
  }));
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.role, 'student');

  const invitedAdmin = await request('/api/auth/register', options('POST', {
    name: 'Invited Admin',
    email: 'invited@example.test',
    password: 'a-safe-test-password',
    confirmPassword: 'a-safe-test-password',
    role: 'admin',
    invitationCode: process.env.ADMIN_INVITATION_CODE,
  }));
  assert.equal(invitedAdmin.status, 201);
  assert.equal((await invitedAdmin.json()).user.role, 'admin');

  const profileRegistered = await request('/api/auth/register', options('POST', {
    name: 'Profile Learner',
    email: 'profile@example.test',
    password: 'a-safe-test-password',
    confirmPassword: 'a-safe-test-password',
    role: 'student',
  }));
  const profileCookies = cookiesFrom(profileRegistered);
  const profileUpdate = await request('/api/auth/profile', options('PATCH', {
    currentPassword: 'a-safe-test-password',
    email: 'profile-renamed@example.test',
    newPassword: 'another-safe-test-password',
  }, profileCookies));
  assert.equal(profileUpdate.status, 200);
  assert.equal((await profileUpdate.json()).user.email, 'profile-renamed@example.test');
  const updatedProfileCookies = cookiesFrom(profileUpdate);
  assert.equal(updatedProfileCookies.length, 2);

  const incorrectCurrentPassword = await request('/api/auth/profile', options('PATCH', {
    currentPassword: 'incorrect-current-password',
    email: 'profile-renamed@example.test',
  }, updatedProfileCookies));
  assert.equal(incorrectCurrentPassword.status, 403);
  const oldProfileLogin = await request('/api/auth/login', options('POST', {
    email: 'profile@example.test',
    password: 'a-safe-test-password',
  }));
  assert.equal(oldProfileLogin.status, 401);
  const updatedProfileLogin = await request('/api/auth/login', options('POST', {
    email: 'profile-renamed@example.test',
    password: 'another-safe-test-password',
  }));
  assert.equal(updatedProfileLogin.status, 200);

  const preflight = await request('/api/auth/login', {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:3001',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,authorization',
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:3001');
  assert.match(preflight.headers.get('access-control-allow-headers'), /content-type/i);
  assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
});
