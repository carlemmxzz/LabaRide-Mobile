const assert = require('node:assert/strict');
const { test } = require('node:test');
const db = {};
const databasePath = require.resolve('../dist/config/database');
require.cache[databasePath] = { id: databasePath, filename: databasePath, loaded: true, exports: { __esModule: true, default: db } };
const { DeliveryController } = require('../dist/controllers/delivery.controller');
const { handoffState } = require('../dist/services/handoff.service');

function fixture(status = 'PickupEnRoute', stage = 'Pickup') {
  const events = [], notifications = [];
  const order = { id: 47, userId: 1, shopId: 5, serviceName: 'Full Service', workflowStatus: status, workflowVersion: 0, shop: { userId: 2, approvalStatus: 'Approved' }, assignments: [{ id: 10, riderId: 3, status: 'Accepted', stage }] };
  db.$transaction = callback => callback(db);
  db.shopService = { findMany: async () => [] };
  db.$queryRaw = async () => [];
  db.transaction = { findUnique: async () => order, update: async ({ data }) => { const { workflowVersion, ...fields } = data; Object.assign(order, fields); order.workflowVersion++; } };
  db.orderEvent = { findMany: async () => events, create: async ({ data }) => { events.push(data); } };
  db.user = { findMany: async () => [{ id: 4 }] };
  db.notification = { createMany: async ({ data }) => { notifications.push(...data); } };
  db.deliveryAssignment = { update: async ({ data }) => Object.assign(order.assignments[0], data) };
  const photos = (stage === 'Pickup' ? ['CustomerPickup', 'ShopDropoff'] : ['ShopCollection', 'CustomerDelivery'])
    .map((kind, index) => ({ id: index + 1, transactionId: order.id, assignmentId: 10, riderId: 3, kind }));
  const matches = (photo, where) => Object.entries(where).every(([key, value]) => key === 'kind' && value?.in ? value.in.includes(photo[key]) : photo[key] === value);
  db.riderHandoverPhoto = {
    findFirst: async ({ where }) => photos.find(photo => matches(photo, where)) || null,
    findMany: async ({ where }) => photos.filter(photo => matches(photo, where)),
  };
  async function act(userId, action, version = order.workflowVersion, extra = {}) {
    let error;
    const req = { params: { id: '47' }, body: { action, expectedVersion: version, ...extra }, user: { userId, isRider: userId === 3, isAdmin: userId === 4 }, app: { get: () => undefined } };
    const res = { status() { return this; }, json(body) { this.body = body; return this; } };
    await DeliveryController.action(req, res, failure => { error = failure; });
    return error;
  }
  return { order, events, notifications, act, photos };
}

test('completion requires both ordered handover photos for this exact order, assignment and rider', async () => {
  for (const stage of ['Pickup', 'Delivery']) {
    const f = fixture(stage === 'Pickup' ? 'PickupAccepted' : 'DeliveryAccepted', stage);
    const valid = f.photos.map(photo => ({ ...photo }));
    f.photos.length = 0;
    assert.equal((await f.act(3, 'completeTrip')).statusCode, 400);
    f.photos.push(valid[1]);
    assert.equal((await f.act(3, 'completeTrip')).statusCode, 400);
    for (const changed of [{ kind: stage === 'Pickup' ? 'ShopDropoff' : 'CustomerDelivery' }, { assignmentId: 99 }, { riderId: 99 }, { transactionId: 99 }]) {
      f.photos[0] = { ...valid[0], ...changed };
      assert.equal((await f.act(3, 'completeTrip')).statusCode, 400);
      assert.equal(f.order.assignments[0].status, 'Accepted');
      assert.equal(f.events.length, 0);
    }
    f.photos.splice(0, f.photos.length, ...valid);
    assert.equal(await f.act(3, 'completeTrip'), undefined);
    assert.equal(f.order.assignments[0].status, 'Completed');
  }
});

test('legacy completion actions require destination photos but no longer require handoff codes', async () => {
  for (const [state, stage, action, code] of [
    ['LaundryPickedUp', 'Pickup', 'droppedOff'], ['OutForDelivery', 'Delivery', 'delivered', '123456'],
  ]) {
    const f = fixture(state, stage);
    f.order.deliveryCode = '123456'; f.photos.length = 0;
    assert.equal((await f.act(3, action, 0, code ? { code } : {})).statusCode, 400);
    assert.equal(f.order.assignments[0].status, 'Accepted');
    f.photos.push({ id: 1, transactionId: f.order.id, assignmentId: 10, riderId: 3, kind: stage === 'Pickup' ? 'ShopDropoff' : 'CustomerDelivery' });
    assert.equal(await f.act(3, action, f.order.workflowVersion), undefined);
  }
});

test('rider completes a pickup in one action and shop receipt remains a separate confirmation', async () => {
  for (const state of ['PickupAccepted', 'PickupEnRoute', 'LaundryPickedUp']) {
    const f = fixture(state);
    f.order.deliveryFee = 73.25;
    f.order.deliveryPricing = { pickupEarnings: 30 };
    assert.equal(await f.act(3, 'completeTrip'), undefined);
    assert.equal(f.order.workflowStatus, 'AtPartner');
    assert.equal(f.order.assignments[0].status, 'Completed');
    assert.equal(f.order.receivedAt, undefined);
    assert.equal(f.order.deliveryFee, 73.25);
    assert.equal(f.order.deliveryPricing.pickupEarnings, 30);
    assert.equal(f.events.length, 1);
    assert.equal(f.events[0].action, 'TripCompleted');
    assert.ok(f.notifications.some(n => n.userId === 2 && /confirm receipt/i.test(n.message)));
    assert.equal(await f.act(2, 'receive'), undefined);
    assert.equal(f.order.workflowStatus, 'LaundryReceived');
    assert.ok(f.order.receivedAt);
  }
});

test('rider completes a return in one action, then the customer confirms final receipt', async () => {
  for (const state of ['DeliveryAccepted', 'CleanLaundryCollected', 'OutForDelivery']) {
    const f = fixture(state, 'Delivery');
    assert.equal(await f.act(3, 'completeTrip'), undefined);
    assert.equal(f.order.workflowStatus, 'Delivered');
    assert.equal(f.order.assignments[0].status, 'Completed');
    assert.equal(f.order.completedAt, undefined);
    assert.equal(await f.act(1, 'confirmReceipt'), undefined);
    assert.equal(f.order.workflowStatus, 'Completed');
  }
});

test('the shop can queue or immediately start received laundry and only readiness opens returns', async () => {
  for (const [collectionMethod, deliveryType, combined] of [
    ['ShopPickup', 'Deliver', true], ['ShopPickup', 'Pickup', false], ['Dropoff', 'Deliver', false],
  ]) {
    const f = fixture('BookingPending');
    Object.assign(f.order, { collectionMethod, deliveryType, assignments: [] });
    assert.ok(await f.act(2, 'receiveAndStart'));
    assert.equal(await f.act(2, 'confirmBooking'), undefined);
    if (collectionMethod === 'ShopPickup') {
      assert.equal(f.order.workflowStatus, 'PickupQueued');
      assert.ok(await f.act(2, 'receiveAndStart'));
      f.order.assignments.push({ id: 10, riderId: 3, status: 'Accepted', stage: 'Pickup' });
      f.order.workflowStatus = 'PickupAccepted';
      assert.equal(await f.act(3, 'completeTrip'), undefined);
    }
    assert.equal(f.order.workflowStatus, 'AtPartner');
    assert.equal((await f.act(1, 'receiveAndStart')).statusCode, 403);
    assert.ok(await f.act(2, 'ready'));
    if (combined) {
      const version = f.order.workflowVersion;
      assert.equal(await f.act(2, 'receiveAndStart', version), undefined);
      assert.ok(await f.act(2, 'receiveAndStart', version));
      assert.equal(+f.order.receivedAt, +f.order.processingStartedAt);
      assert.ok(f.notifications.some(n => n.userId === 1 && /received your laundry and started/.test(n.message)));
    } else {
      assert.equal(await f.act(2, 'receive'), undefined);
      assert.equal(f.order.status, 'Queued');
      assert.ok(f.order.receivedAt);
      assert.equal(f.order.processingStartedAt, undefined);
      assert.ok(await f.act(2, 'ready'));
      assert.equal(await f.act(2, 'startProcessing'), undefined);
    }
    assert.equal(f.order.workflowStatus, 'Processing');
    assert.ok(f.order.processingStartedAt);
    assert.equal(f.order.washingStartedAt, undefined);
    assert.equal(f.order.readyAt, undefined);
    const estimatedReadyAt = new Date(Date.now() + 60000).toISOString();
    assert.equal(await f.act(2, 'updateEstimate', f.order.workflowVersion, { estimatedReadyAt }), undefined);
    assert.equal(f.order.estimatedReadyAt.toISOString(), estimatedReadyAt);
    assert.equal(f.order.workflowStatus, 'Processing');
    assert.equal(await f.act(2, 'ready'), undefined);
    assert.equal(f.order.workflowStatus, deliveryType === 'Pickup' ? 'ReadyForCollection' : 'ReadyForDelivery');
    if (deliveryType === 'Pickup') {
      assert.equal(await f.act(2, 'completeCollection'), undefined);
      assert.equal(f.order.workflowStatus, 'Completed');
    }
  }
});

test('previous machine stages can finish directly from their current stage', async () => {
  for (const stage of ['Washing', 'Drying', 'Folding']) {
    const f = fixture(stage);
    f.order.assignments = [];
    f.order.deliveryType = 'Deliver';
    assert.equal(await f.act(2, 'ready'), undefined);
    assert.equal(f.order.workflowStatus, 'ReadyForDelivery');
  }
});

test('trip completion rejects other actors, stale versions, reassigned jobs and repeated submissions', async () => {
  const f = fixture('PickupAccepted');
  assert.equal((await f.act(1, 'completeTrip')).statusCode, 403);
  assert.equal((await f.act(2, 'completeTrip')).statusCode, 403);
  assert.ok(await f.act(3, 'completeTrip', 99));
  f.order.assignments[0].status = 'Reassigned';
  assert.equal((await f.act(3, 'completeTrip')).statusCode, 403);
  f.order.assignments[0].status = 'Accepted';
  assert.equal(await f.act(3, 'completeTrip'), undefined);
  assert.ok(await f.act(3, 'completeTrip'));
  assert.equal(f.events.length, 1);
  const notStarted = fixture('PickupQueued');
  assert.ok(await notStarted.act(3, 'completeTrip'));
});

test('booking confirmation needs no explanation and keeps issue reason requirements', async () => {
  const f = fixture('BookingPending'); f.order.assignments = [];
  assert.equal(await f.act(2, 'confirmBooking', 0), undefined);
  assert.equal(f.order.workflowStatus, 'PickupQueued');
  assert.ok(!f.events[0].detail?.includes('undefined'));
  const issue = await f.act(2, 'issue', f.order.workflowVersion, { note: 'ok' });
  assert.match(issue.errors[0].message, /at least 5/);
  assert.equal(f.events.length, 1);
});

test('customer pickup requires rider arrival, customer handover, then rider receipt', async () => {
  const f = fixture();
  assert.match((await f.act(3, 'receiveHandoff')).message, /Wait for/);
  assert.match((await f.act(1, 'releaseHandoff')).message, /mark arrival/);
  assert.equal((await f.act(1, 'arriveHandoff')).statusCode, 403);
  assert.equal(await f.act(3, 'arriveHandoff'), undefined);
  assert.equal(f.order.workflowStatus, 'PickupEnRoute');
  assert.match((await f.act(3, 'arriveHandoff')).message, /already/);
  assert.equal((await f.act(2, 'releaseHandoff')).statusCode, 403);
  assert.equal((await f.act(4, 'releaseHandoff')).statusCode, 403);
  assert.equal((await f.act(3, 'releaseHandoff')).statusCode, 403);
  assert.equal(await f.act(1, 'releaseHandoff'), undefined);
  assert.match((await f.act(1, 'releaseHandoff')).message, /already/);
  assert.equal((await f.act(1, 'receiveHandoff')).statusCode, 403);
  assert.equal(await f.act(3, 'receiveHandoff'), undefined);
  assert.equal(f.order.workflowStatus, 'LaundryPickedUp');
  assert.equal(f.order.assignments[0].status, 'Accepted');
  assert.ok(f.notifications.some(item => item.audience === 'customer' && item.title === 'Your pickup rider has arrived'));
  assert.ok(f.notifications.some(item => item.audience === 'rider' && item.title === 'Customer confirmed handover'));
});

test('shop collection and final delivery follow the appropriate counterpart confirmation', async () => {
  for (const [status, counterpart, result] of [['DeliveryAccepted', 2, 'CleanLaundryCollected'], ['OutForDelivery', 1, 'Completed']]) {
    const f = fixture(status, 'Delivery');
    assert.equal(await f.act(3, 'arriveHandoff'), undefined);
    if(status==='DeliveryAccepted') {
      assert.equal(f.notifications.find(item=>item.shopMode).title,'Rider arrived at the shop');
      assert.match(f.notifications.find(item=>item.shopMode).message,/Hand over the clean laundry/);
      assert.match(f.notifications.find(item=>item.audience==='customer').message,/at the shop to collect your clean laundry/);
    }
    assert.equal((await f.act(counterpart === 1 ? 2 : 1, 'releaseHandoff')).statusCode, 403);
    assert.equal(await f.act(counterpart, 'releaseHandoff'), undefined);
    assert.equal(await f.act(3, 'receiveHandoff'), undefined);
    assert.equal(f.order.workflowStatus, result);
    assert.equal(f.order.completedAt instanceof Date, result === 'Completed');
    assert.equal(f.order.assignments[0].status, result === 'Completed' ? 'Completed' : 'Accepted');
  }
});

test('stale versions, reassignment, and closed orders cannot reuse handover confirmation', async () => {
  const f = fixture();
  await f.act(3, 'arriveHandoff');
  assert.match((await f.act(1, 'releaseHandoff', 0)).message, /Order changed/);
  await f.act(1, 'releaseHandoff');
  f.order.assignments[0].id = 11;
  assert.equal(handoffState(f.order, f.events).released, false);
  assert.match((await f.act(3, 'receiveHandoff')).message, /Wait for/);
  f.order.assignments[0].status = 'Reassigned';
  assert.equal(handoffState(f.order, f.events), undefined);
  assert.match((await f.act(3, 'arriveHandoff')).message, /not ready/);
  f.order.workflowStatus = 'Cancelled';
  assert.match((await f.act(3, 'arriveHandoff')).message, /closed/);
});


test('drop-off confirmation waits for shop receipt; shop pickup queues a rider for either return method', async () => {
  for (const collectionMethod of ['Dropoff', 'ShopPickup']) {
    for (const deliveryType of ['Deliver', 'Pickup']) {
      const f = fixture('BookingPending');
      Object.assign(f.order, { collectionMethod, deliveryType, requestedPickupAt: new Date(Date.now() + 3600000) });
      f.order.assignments = [];
      assert.equal(await f.act(2, 'confirmBooking', undefined, { note: 'ok' }), undefined);
      assert.equal(f.order.workflowStatus, collectionMethod === 'Dropoff' ? 'AtPartner' : 'PickupQueued');
      assert.equal(f.order.status, 'Accepted');
      assert.equal(f.order.receivedAt, undefined);
      if (collectionMethod === 'ShopPickup') assert.equal(f.order.confirmedPickupAt, f.order.requestedPickupAt);
      else {
        assert.equal(await f.act(2, 'receive'), undefined);
        assert.equal(f.order.status, 'Queued');
        assert.ok(f.order.receivedAt instanceof Date);
        assert.equal(await f.act(2, 'wash'), undefined);
        assert.equal(f.order.status, 'Processing');
        assert.ok(f.order.processingStartedAt instanceof Date);
      }
    }
  }
});

test('customer collection completes at the shop without a return rider job', async () => {
  const f = fixture('Folding'); Object.assign(f.order, { deliveryType: 'Pickup', collectionMethod: 'ShopPickup', assignments: [] });
  assert.equal(await f.act(2, 'ready'), undefined);
  assert.equal(f.order.workflowStatus, 'ReadyForCollection');
  assert.equal(f.order.status, 'Ready');
  assert.ok(f.order.readyAt instanceof Date);
  assert.match((await f.act(1, 'completeCollection')).message, /Only this laundry partner/);
  assert.equal(await f.act(2, 'completeCollection'), undefined);
  assert.equal(f.order.workflowStatus, 'Completed');
  assert.equal(f.order.status, 'Completed');
});

test('managed ready estimates require receipt, partner access, a future time and revision reason', async () => {
  const f = fixture('AtPartner'); f.order.assignments = [];
  const estimatedReadyAt = new Date(Date.now() + 86400000).toISOString();
  assert.match((await f.act(2, 'updateEstimate', undefined, { estimatedReadyAt })).message, /Receive the laundry/);
  f.order.workflowStatus = 'LaundryReceived';
  assert.match((await f.act(1, 'updateEstimate', undefined, { estimatedReadyAt })).message, /Only this laundry partner/);
  assert.match((await f.act(2, 'updateEstimate', undefined, { estimatedReadyAt: '2020-01-01T00:00:00Z' })).message, /future/);
  assert.equal(await f.act(2, 'updateEstimate', undefined, { estimatedReadyAt }), undefined);
  assert.equal(f.order.workflowStatus, 'LaundryReceived');
  assert.equal(f.order.estimatedReadyAt.toISOString(), estimatedReadyAt);
  assert.match((await f.act(2, 'updateEstimate', undefined, { estimatedReadyAt })).message, /Explain the revised/);
  assert.equal(await f.act(2, 'updateEstimate', undefined, { estimatedReadyAt, note: 'Queue increased' }), undefined);
  assert.equal(f.order.estimateReason, 'Queue increased');
});
