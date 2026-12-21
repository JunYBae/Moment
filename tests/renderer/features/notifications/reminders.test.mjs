import test from 'node:test';
import assert from 'node:assert/strict';
import { dueReminders, startedReminders } from '../../../../src/renderer/features/notifications/reminders.mjs';

const event = { id: 'task', title: 'Task', date: '2026-12-10', start: '10:00', end: '11:00', done: false };

test('reminds at ten minutes before the local start time and not after it', () => {
  assert.equal(dueReminders([event], new Date(2026, 11, 10, 9, 49, 59)).length, 0);
  assert.equal(dueReminders([event], new Date(2026, 11, 10, 9, 50, 0)).length, 1);
  assert.equal(dueReminders([event], new Date(2026, 11, 10, 10, 0, 1)).length, 0);
});

test('deduplicates a scheduled occurrence while allowing a rescheduled time', () => {
  const now = new Date(2026, 11, 10, 9, 55);
  const [reminder] = dueReminders([event], now);
  const seen = { [reminder.key]: reminder.start };
  assert.equal(dueReminders([event], now, seen).length, 0);
  assert.equal(dueReminders([{ ...event, start: '10:05' }], now, seen).length, 1);
});

test('handles tomorrow across midnight and excludes unscheduled, all-day and completed tasks', () => {
  const now = new Date(2026, 11, 10, 23, 55);
  const tomorrow = { ...event, date: '2026-12-11', start: '00:05' };
  const events = [tomorrow, { ...event, id: 'done', done: true }, { ...event, id: 'all-day', allDay: true }, { ...event, id: 'inbox', date: null }];
  assert.deepEqual(dueReminders(events, now).map((item) => item.event.id), ['task']);
});

test('recurring reminders use each occurrence and respect its completion and deletion', () => {
  const recurring = { ...event, recurrence: { unit: 'day', interval: 1 }, exceptions: { '2026-12-11': { done: true }, '2026-12-12': { deleted: true } } };
  assert.equal(dueReminders([recurring], new Date(2026, 11, 10, 9, 50)).length, 1);
  assert.equal(dueReminders([recurring], new Date(2026, 11, 11, 9, 50)).length, 0);
  assert.equal(dueReminders([recurring], new Date(2026, 11, 12, 9, 50)).length, 0);
  assert.equal(dueReminders([recurring], new Date(2026, 11, 13, 9, 50)).length, 1);
});

test('start notifications are distinct from advance reminders and expire after the grace period', () => {
  const now = new Date(2026, 11, 10, 10, 0);
  const [started] = startedReminders([event], now);
  assert.equal(started.kind, 'started');
  assert.equal(started.event.end, '11:00');
  assert.equal(startedReminders([event], now, { [started.key]: started.start }).length, 0);
  assert.equal(startedReminders([event], new Date(2026, 11, 10, 10, 1, 1)).length, 0);
  assert.equal(startedReminders([{ ...event, done: true }], now).length, 0);
});
