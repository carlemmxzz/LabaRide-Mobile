const assert = require('node:assert/strict');
const { test } = require('node:test');
const bcrypt = require('bcryptjs');
const db = { user: {} };
const databasePath = require.resolve('../dist/config/database');
require.cache[databasePath] = { id: databasePath, filename: databasePath, loaded: true, exports: { __esModule: true, default: db } };
const envPath = require.resolve('../dist/config/env');
require.cache[envPath] = { id: envPath, filename: envPath, loaded: true, exports: { env: { JWT_SECRET: 'onboarding-test-secret' } } };
const { AuthController } = require('../dist/controllers/auth.controller');
const { UserController } = require('../dist/controllers/user.controller');

async function invoke(controller, method, req) {
  let error;
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  await controller[method](req, res, failure => { error = failure; });
  if (error) throw error;
  assert.equal(res.body.success, true);
  return res.body.data;
}

test('signup, profile save, later login and session verification expose persisted onboarding details without passwords', async () => {
  let user = null;
  db.user.findUnique = async ({ select } = {}) => user && (select
    ? Object.fromEntries(Object.keys(select).map(key => [key, user[key]])) : user);
  db.user.create = async ({ data }) => (user = { id: 7, isShopOwner: false, isAdmin: false, isRider: false, phone: null, birthdate: null, gender: null, ...data });
  db.user.update = async ({ data }) => (user = { ...user, ...data });
  const body = { name: 'Maria Santos', email: 'maria@example.invalid', password: 'Password123', confirmPassword: 'Password123' };
  const created = await invoke(AuthController, 'signup', { body });
  for (const field of ['phone', 'birthdate', 'gender']) assert.equal(created.user[field], null);
  assert.equal(created.user.password, undefined);
  const incomplete = await invoke(AuthController, 'login', { body });
  assert.equal(incomplete.user.phone, null);
  const details = { name: 'Maria Reyes', phone: '09123456789', birthdate: '2000-02-29', gender: 'Female' };
  await invoke(UserController, 'updateUser', { params: { userId: '7' }, user: { userId: 7 }, body: details });
  for (const session of [
    await invoke(AuthController, 'login', { body }),
    await invoke(AuthController, 'verifyToken', { user: { userId: 7 } }),
  ]) {
    assert.equal(session.user.name, details.name);
    assert.equal(session.user.email, body.email);
    assert.equal(session.user.phone, details.phone);
    assert.equal(session.user.birthdate.toISOString().slice(0, 10), details.birthdate);
    assert.equal(session.user.gender, details.gender);
    assert.equal(session.user.password, undefined);
  }
  assert.equal(await bcrypt.compare(body.password, user.password), true);
});
