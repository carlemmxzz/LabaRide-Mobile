const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, mocks) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/design', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  new Function('module', 'exports', 'require', code)(module, module.exports, name => mocks[name] || require(name));
  return module.exports;
}
const storage = new Map();
const { useNotificationBadgeStore: store } = load('notification-badge-store.ts', {
  '@react-native-async-storage/async-storage': {
    getItem: async key => storage.get(key) || null,
    setItem: async (key, value) => { storage.set(key, value); },
    removeItem: async key => { storage.delete(key); },
  },
});
let user = { id: 7 };
const records = new Map();
const key = (id, scope) => ['notifications', id, !!scope.shopMode, scope.audience];
const scopeKey = scope => JSON.stringify(key(user?.id, scope));
const { NotificationBell } = load('NotificationBell.tsx', {
  './notification-badge-store': { useNotificationBadgeStore: select => select(store.getState()) },
  'react-native': { View: 'View', Text: 'Text' },
  'lucide-react-native': { Bell: 'Bell' },
  './theme': { usePalette: () => ({ primary: '#176B7B', danger: '#B42318', white: '#FFFFFF' }) },
  '../store/authStore': { useAuthStore: select => select({ user }) },
  './useNotificationToasts': { notificationQueryKey: key, useNotifications: scope => ({ data: records.get(scopeKey(scope)) }) },
});
function badge(scope) {
  const tree = NotificationBell(scope);
  return { label: tree.props.accessibilityLabel, element: tree.props.children[1] };
}

test('all role bells count new items, clear on inbox viewing, and count subsequent arrivals separately', async () => {
  await store.persist.rehydrate();
  const scopes = [{}, { shopMode: true }, { audience: 'rider' }, { audience: 'admin' }];
  for (const scope of scopes) records.set(scopeKey(scope), [{ id: 1, readAt: null }, { id: 2, readAt: null }, { id: 3, readAt: 'read' }]);
  for (const scope of scopes) {
    assert.equal(badge(scope).element.props.children.props.children, 2);
    assert.equal(badge(scope).label, 'Notifications, 2 new notifications');
    const items = records.get(scopeKey(scope));
    store.getState().view(scopeKey(scope), items);
    assert.equal(badge(scope).element, false);
    assert.equal(items[0].readAt, null, 'Opening the inbox does not mark notifications read');
    items.push({ id: 4, readAt: null });
    assert.equal(badge(scope).element.props.children.props.children, 1);
    assert.equal(badge(scope).label, 'Notifications, 1 new notification');
  }
  await store.persist.rehydrate();
  assert.equal(badge({}).element.props.children.props.children, 1, 'Cleared history survives storage rehydration');
  user = { id: 8 };
  records.set(scopeKey({}), [{ id: 1, readAt: null }]);
  assert.equal(badge({}).element.props.children.props.children, 1, 'Another account has separate history');
});

test('large counters display 99+ while accessibility keeps the exact count', () => {
  user = { id: 9 };
  records.set(scopeKey({}), Array.from({ length: 120 }, (_, i) => ({ id: i + 1, readAt: null })));
  assert.equal(badge({}).element.props.children.props.children, '99+');
  assert.equal(badge({}).label, 'Notifications, 120 new notifications');
  store.setState({ hydrated: false });
  assert.equal(badge({}).element, false, 'Do not flash old counts before storage loads');
  store.setState({ hydrated: true });
  user = null;
  assert.equal(badge({}).element, false);
});
