const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('module', 'exports', 'require', code)(module, module.exports, name => load(path.resolve(path.dirname(file), name + '.ts')));
  return module.exports;
}
const { notificationPresentation, matchesNotification, markNotificationsRead } = load(path.join(__dirname, '../src/design/notification-presentation.ts'));
const { orderNotificationCopy } = load(path.join(__dirname, '../../server/src/utils/order-notification-copy.ts'));
test('19 notification events share the intended icons across every role', () => {
  const cases = [
    ['BookingPending', '', 'clipboard', 'neutral'], ['Accepted', '', 'clipboard', 'neutral'], ['', 'ReadyEstimateUpdated', 'clipboard', 'neutral'],
    ['PickupQueued', '', 'clock', 'amber'], ['ReadyForDelivery', '', 'clock', 'amber'], ['ReadyForCollection', '', 'clock', 'amber'],
    ['DeliveryAssigned', '', 'bike', 'blue'], ['DeliveryAccepted', '', 'bike', 'blue'], ['LaundryPickedUp', '', 'bike', 'blue'], ['CleanLaundryCollected', '', 'bike', 'blue'],
    ['DeliveryAccepted', 'HandoffArrived', 'package', 'blue'], ['AtPartner', '', 'package', 'blue'], ['DeliveryAccepted', 'HandoffReleased', 'package', 'blue'], ['AtPartner', 'TripCompleted', 'package', 'amber'],
    ['LaundryReceived', '', 'washing', 'purple'], ['Washing', '', 'washing', 'purple'], ['Drying', '', 'washing', 'purple'], ['Folding', '', 'washing', 'purple'], ['Completed', '', 'check', 'green'],
  ];
  for (const [status, action, icon, tone] of cases) for (const audience of ['customer', 'partner', 'rider', 'admin']) {
    const copy = orderNotificationCopy({ status, action, audience, orderId: 42 });
    const actual = notificationPresentation(copy);
    assert.equal(actual.icon, icon, `${audience}: ${copy.title}`);
    assert.equal(actual.tone, tone, `${audience}: ${copy.title}`);
  }
});
test('search, status and local calendar boundaries combine correctly', () => {
  const now = new Date(2026, 10, 29, 15);
  const item = { transactionId: 42, title: 'Washing started', message: 'Laundry added to queue', createdAt: new Date(2026, 10, 29, 8).toISOString(), readAt: null };
  for (const search of ['#42', 'washing', 'QUEUE']) assert.ok(matchesNotification(item, search, 'Unread', 'Today', now));
  assert.equal(matchesNotification(item, '', 'Read', 'Any time', now), false);
  assert.equal(matchesNotification(item, '999', 'All', 'Any time', now), false);
  assert.ok(matchesNotification({ ...item, createdAt: new Date(2026, 10, 23).toISOString() }, '', 'All', 'Last 7 days', now));
  assert.equal(matchesNotification({ ...item, createdAt: new Date(2026, 10, 22, 23, 59).toISOString() }, '', 'All', 'Last 7 days', now), false);
});
test('bulk read limits concurrency and reports partial failure without losing successes', async () => {
  let active = 0, peak = 0;
  const result = await markNotificationsRead([1,2,3,4,5,6,7,8,9], async id => {
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setTimeout(resolve, 2));
    active--;
    if (id === 3) throw new Error('Offline');
  });
  assert.equal(peak, 4);
  assert.deepEqual(result.failed, [3]);
  assert.deepEqual(result.successful, [1,2,4,5,6,7,8,9]);
});
