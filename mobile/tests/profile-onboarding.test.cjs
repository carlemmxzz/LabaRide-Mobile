const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ts = require('typescript'), React = require('react');
function load(file, imports = {}, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, ...globals, require(name) {
    if (name === 'react/jsx-runtime') return require(name);
    assert.ok(name in imports, name); return imports[name];
  } });
  return exports;
}
const values = load('design/form-values.ts');
const completion = load('navigation/profile-onboarding.ts', { '../design/form-values': values });
const full = { id: 7, name: 'Maria Santos', email: 'maria@example.invalid', phone: '09123456789', birthdate: '2000-02-29T00:00:00.000Z', gender: 'Female' };

test('completion uses all saved required fields and validates them, independent of a local completion flag', () => {
  assert.equal(completion.needsProfileOnboarding(full), false);
  for (const field of ['name', 'email', 'phone', 'birthdate', 'gender']) {
    assert.equal(completion.needsProfileOnboarding({ ...full, [field]: ' ', onboardingComplete: true }), true, field);
  }
  for (const change of [{ phone: 'abc' }, { birthdate: '2025-02-29' }, { birthdate: '9999-01-01' }, { gender: 'Other' }]) {
    assert.equal(completion.needsProfileOnboarding({ ...full, ...change }), true);
  }
});

function guarded(user, segments, params = {}) {
  const { ProfileOnboardingGuard } = load('navigation/ProfileOnboardingGuard.tsx', {
    'expo-router': { Redirect: 'Redirect', useSegments: () => segments, useGlobalSearchParams: () => params },
    '../store/authStore': { useAuthStore: select => select({ user }) }, './profile-onboarding': completion,
  });
  return ProfileOnboardingGuard({ children: React.createElement('MainPage') });
}

test('incomplete accounts cannot bypass onboarding using main URLs, other flows, login, or browser Back', () => {
  for (const [segments, params] of [
    [['(user)', 'home']], [['(user)', 'profile', 'index']], [['shop', 'home']],
    [['(flows)', '[flow]'], { flow: 'registration-complete' }], [['(auth)', 'login']],
    [['(user)', 'shops', '[id]'], { id: '101' }],
  ]) {
    const result = guarded({ ...full, phone: null }, segments, params);
    assert.equal(result.type, 'Redirect'); assert.equal(result.props.href.params.flow, 'user-details');
  }
  assert.equal(guarded({ ...full, phone: null }, ['shop', 'home']).props.href.params.intent, 'shop');
  assert.equal(guarded({ ...full, phone: null }, ['(user)', 'shops', '[id]'], { id: '101' }).props.href.params.returnShopId, '101');
});

test('onboarding itself stays accessible, and successful completion unlocks the main page immediately', () => {
  assert.equal(guarded({ ...full, phone: null }, ['(flows)', '[flow]'], { flow: 'user-details' }).props.children.type, 'MainPage');
  assert.equal(guarded(full, ['(user)', 'home']).props.children.type, 'MainPage');
});

test('guest shop browsing, administrators and rider application flows keep their existing access', () => {
  for (const user of [null, { isAdmin: true }, { isRider: true }, { riderApplicationStatus: 'Draft' }]) {
    assert.equal(guarded(user, ['(user)', 'shops', 'index']).props.children.type, 'MainPage');
  }
});

test('the root navigator applies the onboarding guard before rendering screen contents', () => {
  const state = { user: { ...full, phone: null } };
  const store = { useAuthStore: select => select(state) };
  const { ProfileOnboardingGuard } = load('navigation/ProfileOnboardingGuard.tsx', {
    'expo-router': { Redirect: 'Redirect', useSegments: () => ['(user)', 'home'], useGlobalSearchParams: () => ({}) },
    '../store/authStore': store, './profile-onboarding': completion,
  });
  const Stack = Object.assign(() => null, { Screen: 'Screen', Protected: 'Protected' });
  const { PanelAccess } = load('navigation/PanelAccess.tsx', {
    'expo-router': { Stack }, '../store/authStore': store, './ProfileOnboardingGuard': { ProfileOnboardingGuard },
  });
  const wrapper = PanelAccess().props.screenLayout({ children: React.createElement('MainPage') });
  assert.equal(wrapper.type(wrapper.props).type, 'Redirect');
});

function session({ saved = full, remote = full, failure, pending } = {}) {
  const storage = new Map([['auth_token', 'old-token'], ['auth_user', JSON.stringify(saved)]]);
  const calls = [];
  const { useAuthStore } = load('store/authStore.ts', {
    zustand: { create: () => initializer => require('zustand/vanilla').createStore(initializer) },
    'react-native': { Platform: { OS: 'android' } },
    'expo-secure-store': { getItemAsync: async key => storage.get(key), setItemAsync: async (key, value) => storage.set(key, value), deleteItemAsync: async key => storage.delete(key) },
    '../api/client': { __esModule: true, default: { post: async (...args) => {
      calls.push(args); if (pending) await pending; if (failure) throw Error('Offline');
      return { data: { user: remote, token: 'fresh-token' } };
    } } },
  });
  return { store: useAuthStore, storage, calls };
}

test('restoring a session checks the server and replaces stale cached onboarding data', async () => {
  const remote = { ...full, phone: null };
  const app = session({ remote }); await app.store.getState().checkAuth();
  assert.equal(app.calls[0][0], '/auth/verify-token');
  assert.equal(app.store.getState().user.phone, null);
  assert.equal(completion.needsProfileOnboarding(app.store.getState().user), true);
  assert.equal(app.store.getState().token, 'fresh-token');
  assert.equal(JSON.parse(app.storage.get('auth_user')).phone, null);
});

test('old sessions without onboarding fields are restored as complete if the database is complete', async () => {
  const app = session({ saved: { id: 7, name: full.name, email: full.email } });
  await app.store.getState().checkAuth();
  assert.equal(completion.needsProfileOnboarding(app.store.getState().user), false);
});

test('a pending or failed profile check cannot grant access based on an old cached profile', async () => {
  let release; const app = session({ failure: true, pending: new Promise(resolve => { release = resolve; }) });
  const checking = app.store.getState().checkAuth();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.store.getState().isLoading, true); assert.equal(app.store.getState().user, null);
  release(); await checking;
  assert.equal(app.store.getState().user, null); assert.ok(app.store.getState().authError);
  assert.equal(app.store.getState().isLoading, false);
});

test('delayed restore success or failure cannot replace a newer signed-in account', async () => {
  for (const failure of [false, true]) {
    let release; const app = session({ failure, pending: new Promise(resolve => { release = resolve; }) });
    const checking = app.store.getState().checkAuth(); await new Promise(resolve => setImmediate(resolve));
    await app.store.getState().setAuth({ ...full, id: 8 }, 'new-login-token');
    release(); await checking;
    assert.equal(app.store.getState().user.id, 8); assert.equal(app.store.getState().authError, null);
  }
});
