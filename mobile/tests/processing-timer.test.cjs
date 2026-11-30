const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const compiled = { exports: {} };
new Function('module', 'exports', ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '../src/design/processing-timer.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText)(compiled, compiled.exports);
const { processingTimers, timerClock, timerPhaseText } = compiled.exports;
const start = Date.parse('2026-10-30T01:00:00Z');
const order = { status: 'Processing', washingMinutes: 30, dryingMinutes: 45, processingStartedAt: new Date(start).toISOString() };

test('the final seconds of a timer do not imply readiness', () => {
  const snapshot = { ...order, workflowStatus: 'Washing' };
  const almostDone = processingTimers(snapshot, start + (30 * 60 - 4) * 1000).phases[0];
  assert.equal(almostDone.seconds, 4);
  assert.ok(almostDone.progress < 1);
  const elapsed = processingTimers(snapshot, start + 30 * 60000).phases[0];
  assert.equal(elapsed.progress, 1);
  assert.equal(elapsed.state, 'elapsed');
  assert.equal(snapshot.workflowStatus, 'Washing', 'Timer expiry does not mark laundry complete');
});

test('the simplified managed status waits for optional machine starts', () => {
  const processing = { ...order, workflowStatus: 'Processing' };
  const now = start + 80 * 60000;
  assert.deepEqual(processingTimers(processing, now).phases.map(phase => phase.state), ['waiting', 'waiting']);
  const washing = { ...processing, washingStartedAt: new Date(start).toISOString() };
  assert.deepEqual(processingTimers(washing, now).phases.map(phase => phase.state), ['elapsed', 'waiting']);
  const drying = { ...washing, dryingStartedAt: new Date(now).toISOString() };
  assert.deepEqual(processingTimers(drying, now).phases.map(phase => phase.state), ['done', 'running']);
  assert.equal(drying.workflowStatus, 'Processing');
});

test('shop countdowns derive from recorded timestamps, including reopening and background gaps', () => {
  const snapshot = { ...order, workflowStatus: 'Washing' };
  const atFive = processingTimers(snapshot, start + 5 * 60000);
  assert.equal(atFive.phases[0].seconds, 25 * 60);
  assert.equal(atFive.phases[0].state, 'running');
  assert.equal(atFive.phases[1].state, 'waiting');
  assert.deepEqual(processingTimers(JSON.parse(JSON.stringify(snapshot)), start + 5 * 60000), atFive);
  assert.equal(processingTimers(snapshot, start + 20 * 60000).phases[0].seconds, 10 * 60);
});

test('washing never starts drying automatically when time elapses', () => {
  const snapshot = { ...order, workflowStatus: 'Washing' };
  const phases = processingTimers(snapshot, start + 50 * 60000).phases;
  assert.equal(phases[0].state, 'elapsed');
  assert.equal(phases[0].seconds, 0);
  assert.equal(phases[1].state, 'waiting');
  assert.equal(timerPhaseText(phases[0]), '0:00 · Time elapsed');
  assert.equal(snapshot.workflowStatus, 'Washing');
});

test('drying uses its own actual start and folding stops both countdowns', () => {
  const drying = { ...order, workflowStatus: 'Drying', dryingStartedAt: new Date(start + 50 * 60000).toISOString() };
  const phases = processingTimers(drying, start + 55 * 60000).phases;
  assert.equal(phases[0].state, 'done');
  assert.equal(phases[1].seconds, 40 * 60);
  assert.equal(phases[1].state, 'running');
  assert.deepEqual(processingTimers({ ...drying, workflowStatus: 'Folding' }, start + 100 * 60000).phases.map(p => p.state), ['done', 'done']);
});

test('original processing status and old processing timestamps never start either timer', () => {
  for (const now of [start, start + 80 * 60000, start + 24 * 3600000]) {
    const phases = processingTimers(order, now).phases;
    assert.deepEqual(phases.map(p=>p.state), ['waiting','waiting']);
    assert.equal(timerPhaseText(phases[0]), '30:00 · Not started');
  }
});

test('original wash and dry phases run only from their independent manual starts', () => {
  const washing = { ...order, washingStartedAt: new Date(start).toISOString() };
  const atForty = processingTimers(washing, start + 40 * 60000).phases;
  assert.equal(atForty[0].state, 'elapsed');
  assert.equal(atForty[1].state, 'waiting');
  const drying = { ...washing, dryingStartedAt: new Date(start + 50 * 60000).toISOString() };
  const afterDryStart = processingTimers(drying, start + 55 * 60000).phases;
  assert.equal(afterDryStart[0].state, 'done');
  assert.equal(afterDryStart[1].seconds, 40 * 60);
  assert.equal(afterDryStart[1].state, 'running');
});

test('missing durations and timestamps remain unknown, and closed or queued orders have no active timers', () => {
  assert.equal(processingTimers({ ...order, workflowStatus: 'Drying' }, start).phases[1].state, 'unavailable');
  assert.equal(processingTimers({ ...order, washingMinutes: null }, start).phases[0].seconds, null);
  assert.equal(processingTimers({ ...order, workflowStatus: 'Washing', processingStartedAt: 'invalid' }, start).phases[0].state, 'unavailable');
  for (const status of ['Pending', 'Accepted', 'Queued', 'Ready', 'Completed', 'Cancelled']) assert.equal(processingTimers({ ...order, status }, start), null);
  assert.equal(processingTimers({ ...order, workflowStatus: 'Completed' }, start), null);
  assert.equal(timerClock(45 * 60), '45:00');
  assert.equal(timerClock(3601), '1:00:01');
  assert.equal(timerClock(-1), '0:00');
});
