const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createTransactionSchema } = require('../dist/validators/transaction.validator');
const location = { address_line_1: '12 Main Street', city: 'Naga', state_province: 'Camarines Sur', postal_code: '4400', country: 'Philippines', address_type: 'Home', latitude: 13.6, longitude: 123.2 };
function input(schedule) { return { ...location, shopId: 1, serviceName: 'Full Service', kiloAmount: 8, deliveryType: 'Deliver', scheduledDate: schedule, scheduledTime: schedule }; }
// Verify the real controller without credentials or writes to the live database.
const databasePath = require.resolve('../dist/config/database');
const database = {};
require.cache[databasePath] = { id: databasePath, filename: databasePath, loaded: true,
  exports: { __esModule: true, default: database } };
const { TransactionController } = require('../dist/controllers/transaction.controller');
const { Prisma } = require('@prisma/client');

async function invoke({ minutes, serviceName = '8Kg Full Service Laundry', deliveryType = 'Deliver', waitingMinutes = 0, omitSchedule = false }) {
  const now = Date.parse('2026-10-13T02:30:00Z');
  const originalClock = Date.now;
  Date.now = () => now + waitingMinutes * 60000;
  let writes = 0, error;
  const notifications = [];
  database.notification = { createMany: async ({ data }) => { notifications.push(...data); return { count: data.length }; } };
  database.user = { findUnique: async () => ({ id: 1, name: 'Test User', email: 'test@example.invalid' }), findMany: async () => [] };
  database.orderEvent = { create: async () => ({}) };
  database.shop = { findUnique: async () => ({ id: 1, userId: 2, approvalStatus: 'Approved', latitude: 13.7, longitude: 123.3, openingTime: '08:00', closingTime: '18:00', services: [
    { id: 1, serviceName, price: new Prisma.Decimal(215), packageKilos: new Prisma.Decimal(8) },
  ], kiloPrices: [] }) };
  database.transaction = { create: async ({ data }) => { writes++; return { ...data, id: 1 }; } };
  database.$transaction = async callback => callback(database);
  database.$queryRaw = async () => [];
  const schedule = new Date(now + minutes * 60000).toISOString();
  const req = { body: { ...input(schedule), serviceName: 'Client claims Wash Only', serviceIds: [1], deliveryType },
    user: { userId: 1 }, app: { get: () => undefined } };
  if (omitSchedule) {
    delete req.body.scheduledDate;
    delete req.body.scheduledTime;
  }
  if (deliveryType === 'Deliver') {
    const { feeFingerprint } = require('../dist/services/delivery-fees');
    const quote = { id: '00000000-0000-4000-8000-000000000001', userId: 1, expiresAt: new Date('2099-01-01'), fingerprint: feeFingerprint({ ...req.body, collectionMethod: 'Dropoff' }, await database.shop.findUnique()), pricing: { deliveryFee: 30 } };
    req.body.deliveryQuoteId = quote.id;
    database.deliveryFeeQuote = { findUnique: async () => quote, update: async () => ({}) };
  }
  const res = { status(code) { this.code = code; return this; }, json(data) { this.body = data; return this; } };
  try { await TransactionController.createTransaction(req, res, failure => { error = failure; }); }
  finally { Date.now = originalClock; }
  return { res, writes, error, notifications };
}


test('return delivery never requires a checkout time or two-hour booking lead time', async () => {
 for (const options of [{minutes:1}, {minutes:119}, {minutes:0,omitSchedule:true}, {minutes:0,deliveryType:'Pickup',omitSchedule:true}]) {
  const result = await invoke(options);
  assert.equal(result.error,undefined);
  assert.equal(result.res.code,201);
  assert.equal(result.res.body.data.scheduledDate,null);
  assert.equal(result.res.body.data.scheduledTime,null);
  assert.equal(result.res.body.data.processingStartedAt,undefined);
  assert.deepEqual(result.notifications.map(item => [item.userId, item.shopMode]), [[1, false], [2, true]]);
 }
});
test('shop pickup requires a complete address and a valid future pickup request', () => {
 for (const requestedPickupAt of [undefined, null, '', 'invalid', '2020-01-01T00:00:00Z']) {
  assert.equal(createTransactionSchema.safeParse({body:{...input(),collectionMethod:'ShopPickup',collectionAddress:location,requestedPickupAt}}).success,false);
 }
 const requestedPickupAt = new Date(Date.now()+60000).toISOString();
 for (const deliveryType of ['Deliver','Pickup']) {
  const parsed = createTransactionSchema.parse({body:{...input(),deliveryType,collectionMethod:'ShopPickup',collectionAddress:location,requestedPickupAt}}).body;
  assert.equal(parsed.requestedPickupAt,requestedPickupAt);
  assert.equal(parsed.scheduledTime,null);
 }
 assert.equal(createTransactionSchema.safeParse({body:{...input(),collectionMethod:'ShopPickup',requestedPickupAt}}).success,false);
});
test('drop-off ignores old return schedules and stale pickup requests', () => {
 const parsed=createTransactionSchema.parse({body:{...input('2020-01-01T00:00:00Z'),requestedPickupAt:'2020-01-01T00:00:00Z'}}).body;
 assert.equal(parsed.scheduledDate,null);
 assert.equal(parsed.scheduledTime,null);
 assert.equal(parsed.requestedPickupAt,null);
});

test('self-service receipt and processing can be recorded together only for an accepted order', async () => {
  const order = { id: 1, userId: 1, shopId: 2, status: 'Accepted', serviceName: 'Full Service', shop: { userId: 2, approvalStatus: 'Approved' } };
  const notifications = [];
  database.$transaction = callback => callback(database);
  database.shopService = { findMany: async () => [] };
  database.notification = { createMany: async ({ data }) => notifications.push(...data) };
  database.transaction = {
    findUnique: async () => ({ ...order }),
    updateMany: async ({ where, data }) => {
      if (where.status !== order.status) return { count: 0 };
      Object.assign(order, data);
      return { count: 1 };
    },
    findUniqueOrThrow: async () => order,
  };
  async function update(status, extra) {
    const req = { params: { id: '1' }, body: { status, ...extra }, user: { userId: 2 }, app: { get: () => undefined } };
    const res = { status(code) { this.code = code; return this; }, json() { return this; } };
    await TransactionController.updateStatus(req, res, error => { throw error; });
    return res.code;
  }
  assert.equal(await update('Processing'), 409);
  assert.equal(await update('Processing', { receiveAndStart: true }), 200);
  assert.ok(order.receivedAt instanceof Date);
  assert.equal(+order.receivedAt, +order.processingStartedAt);
  assert.equal(order.washingStartedAt, undefined);
  assert.equal(notifications.length, 2);
  assert.match(notifications[0].message, /received your laundry and started/);
  assert.equal(await update('Processing', { receiveAndStart: true }), 409);
  assert.equal(notifications.length, 2);
  assert.equal(await update('Ready'), 200);
  assert.equal(await update('Completed'), 200);
});
