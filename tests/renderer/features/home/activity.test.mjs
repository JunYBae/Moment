import test from 'node:test';
import assert from 'node:assert/strict';
import { expandEvents, updateOccurrence } from '../../../../src/renderer/features/events/recurrence.mjs';
import { completedActivity } from '../../../../src/renderer/features/home/activity.mjs';

test('completed multi-day events fill each date including the end date and count as one event', () => {
  const dates = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
  const today = '2026-12-10';
  const range = { id: 'trip', date: '2026-12-09', endDate: '2026-12-11', allDay: true, done: true };
  const events = [
    range,
    { id: 'meeting', date: today, done: true },
    { id: 'inbox', date: null, done: true },
    { id: 'future', date: '2026-12-12', done: true },
  ];
  const activity = completedActivity(events, dates, today);
  assert.deepEqual(activity.counts, new Map([
    ['2026-12-09', 1],
    ['2026-12-10', 2],
    ['2026-12-11', 1],
  ]));
  assert.equal(activity.total, 2);

  const unchecked = completedActivity([{ ...range, done: false }, ...events.slice(1)], dates, today);
  assert.deepEqual(unchecked.counts, new Map([[today, 1]]));
  assert.equal(unchecked.total, 1);
});

test('only the completed occurrence contributes when a multi-day series crosses the start of the chart', () => {
  const series = {
    id: 'series', date: '2026-12-07', endDate: '2026-12-09', allDay: true, done: false,
    recurrence: { unit: 'week', interval: 1 },
  };
  const [occurrence] = expandEvents([series], ['2026-12-07']);
  const events = updateOccurrence([series], { ...occurrence, done: true });
  const dates = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-14', '2026-12-15', '2026-12-16'];
  const activity = completedActivity(events, dates, '2026-12-16');
  assert.deepEqual(activity.counts, new Map([
    ['2026-12-08', 1],
    ['2026-12-09', 1],
  ]));
  assert.equal(activity.total, 1);
});
