import test from 'node:test';
import assert from 'node:assert/strict';
import { createReminderScheduler } from '../../../../src/renderer/features/notifications/reminderScheduler.mjs';

const event = { id: 'one', title: 'Meeting', date: '2026-12-10', start: '10:00', end: '11:00' };

test('reset clears previous history so restored events are scheduled afresh', () => {
  const delivered = [];
  let written;
  const scheduler = createReminderScheduler({
    now: () => new Date(2026, 11, 10, 9, 55), readSeen: () => ({}),
    writeSeen: (value) => { written = { ...value }; }, onDue: (items) => delivered.push(...items),
    setTimer: () => 1, clearTimer: () => {},
  });
  scheduler.sync([event]);
  assert.equal(delivered.length, 1);
  scheduler.reset();
  assert.deepEqual(written, {});
  scheduler.sync([event]);
  assert.equal(delivered.length, 2);
  scheduler.stop();
});

test('main-process scheduling fires at ten minutes and deduplicates later syncs', () => {
  let current = new Date(2026, 11, 10, 9, 49, 30);
  let pending;
  let written;
  const delivered = [];
  const scheduler = createReminderScheduler({
    now: () => current,
    readSeen: () => ({}),
    writeSeen: (value) => { written = { ...value }; },
    onDue: (items) => delivered.push(...items),
    setTimer: (callback, delay) => { pending = { callback, delay }; return pending; },
    clearTimer: () => {},
  });
  scheduler.sync([event]);
  assert.equal(pending.delay, 30000);
  assert.equal(delivered.length, 0);
  current = new Date(2026, 11, 10, 9, 50);
  pending.callback();
  assert.equal(delivered.length, 1);
  assert.equal(written[delivered[0].key], delivered[0].start);
  scheduler.sync([event]);
  assert.equal(delivered.length, 1);
  scheduler.stop();
});

test('previous in-app reminder history prevents a duplicate after migration', () => {
  const current = new Date(2026, 11, 10, 9, 55);
  const key = JSON.stringify([event.id, event.date, event.start]);
  const delivered = [];
  const scheduler = createReminderScheduler({
    now: () => current,
    readSeen: () => ({}),
    writeSeen: () => {},
    onDue: (items) => delivered.push(...items),
    setTimer: () => 1,
    clearTimer: () => {},
  });
  scheduler.sync([event], { [key]: new Date(2026, 11, 10, 10, 0).getTime() });
  assert.equal(delivered.length, 0);
  scheduler.stop();
});

test('a start notification fires even when the advance reminder was already dismissed', () => {
  let current = new Date(2026, 11, 10, 9, 50);
  let pending;
  const delivered = [];
  const scheduler = createReminderScheduler({
    now: () => current,
    readSeen: () => ({}),
    writeSeen: () => {},
    onDue: (items) => delivered.push(...items),
    setTimer: (callback, delay) => { pending = { callback, delay }; return pending; },
    clearTimer: () => {},
  });
  scheduler.sync([event]);
  assert.equal(delivered[0].kind, 'upcoming');
  assert.equal(pending.delay, 60000);
  current = new Date(2026, 11, 10, 10, 0, 1);
  pending.callback();
  assert.equal(delivered.length, 2);
  assert.equal(delivered[1].kind, 'started');
  assert.equal(delivered[1].baseKey, delivered[0].key);
  scheduler.sync([event]);
  assert.equal(delivered.length, 2);
  scheduler.stop();
});

test('resume catches a recent start once, skipping finished and disabled events', () => {
  let current = new Date(2026,11,10,9,59);
  const calls = [];
  const scheduler = createReminderScheduler({
    now:()=>current, readSeen:()=>({}), writeSeen:()=>{},
    onDue:items=>calls.push(...items), setTimer:()=>1, clearTimer:()=>{},
  });
  scheduler.sync([{...event,lead:0},{...event,id:'finished',lead:0,end:'10:01'},{...event,id:'off',lead:-1}]);
  current = new Date(2026,11,10,10,3);
  scheduler.check();
  scheduler.check();
  assert.deepEqual(calls.map(r=>[r.event.id,r.kind]),[['one','started']]);
});

test('changing the advance interval re-arms the alert without changing the start key', () => {
  let current = new Date(2026,11,10,9,50);
  const calls = [];
  const scheduler = createReminderScheduler({
    now:()=>current, readSeen:()=>({}), writeSeen:()=>{},
    onDue:items=>calls.push(...items), setTimer:()=>1, clearTimer:()=>{},
  });
  scheduler.sync([event]);
  scheduler.sync([{...event,lead:5}]);
  assert.equal(calls.length,1);
  current = new Date(2026,11,10,9,55);
  scheduler.check();
  assert.equal(calls.length,2);
  assert.notEqual(calls[0].key,calls[1].key);
  assert.equal(calls[0].startKey,calls[1].startKey);
});
