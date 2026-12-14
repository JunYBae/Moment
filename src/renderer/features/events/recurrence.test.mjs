import test from 'node:test';
import assert from 'node:assert/strict';
import { expandEvents, matchesRecurrence, updateOccurrence } from './recurrence.mjs';

const series = {
  id: 'series', title: 'Task', date: '2026-12-07', start: '09:00', end: '10:00', done: false,
  recurrence: { unit: 'week', interval: 2, weekdays: [1, 3], until: '2026-12-23' },
};

test('custom weekly recurrence respects weekdays, interval and ending date', () => {
  assert.equal(matchesRecurrence(series, '2026-12-09'), true);
  assert.equal(matchesRecurrence(series, '2026-12-16'), false);
  assert.equal(matchesRecurrence(series, '2026-12-23'), true);
  assert.equal(matchesRecurrence(series, '2026-12-28'), false);
});

test('editing one occurrence preserves the rest of the series', () => {
  const occurrence = expandEvents([series], ['2026-12-09'])[0];
  const updated = updateOccurrence([series], { ...occurrence, done: true, date: '2026-12-10' });
  const moved = expandEvents(updated, ['2026-12-09', '2026-12-10', '2026-12-21']);
  assert.equal(moved.find((event) => event.occurrenceDate === '2026-12-09').date, '2026-12-10');
  assert.equal(moved.find((event) => event.occurrenceDate === '2026-12-09').done, true);
  assert.equal(moved.find((event) => event.occurrenceDate === '2026-12-21').done, false);
});

test('an occurrence moved to the inbox is retained without removing later events', () => {
  const occurrence = expandEvents([series], ['2026-12-09'])[0];
  const updated = updateOccurrence([series], { ...occurrence, date: null, start: null, end: null });
  const result = expandEvents(updated, ['2026-12-21']);
  assert.equal(result.find((event) => event.occurrenceDate === '2026-12-09').date, null);
  assert.equal(result.find((event) => event.occurrenceDate === '2026-12-21').date, '2026-12-21');
});

test('one recurring occurrence can become all-day without changing other occurrences', () => {
  const occurrence = expandEvents([series], ['2026-12-09'])[0];
  const updated = updateOccurrence([series], { ...occurrence, allDay: true, start: null, end: null });
  const result = expandEvents(updated, ['2026-12-09', '2026-12-21']);
  assert.equal(result.find((event) => event.date === '2026-12-09').allDay, true);
  assert.equal(result.find((event) => event.date === '2026-12-09').start, null);
  assert.equal(result.find((event) => event.date === '2026-12-21').start, '09:00');
});

test('a multi-day event is visible on each date including its end date', () => {
  const event = { id: 'trip', date: '2026-12-30', endDate: '2027-01-02', allDay: true };
  assert.equal(expandEvents([event], ['2027-01-01']).length, 1);
  assert.equal(expandEvents([event], ['2027-01-02']).length, 1);
  assert.equal(expandEvents([event], ['2027-01-03']).length, 0);
  assert.equal(expandEvents([{ ...event, endDate: undefined }], ['2026-12-30']).length, 1);
});

test('recurring multi-day events cover later dates and preserve per-occurrence changes', () => {
  const repeated = { ...series, allDay: true, start: null, end: null, date: '2026-12-07', endDate: '2026-12-09', recurrence: { unit: 'week', interval: 1 } };
  const first = expandEvents([repeated], ['2026-12-15'])[0];
  assert.equal(first.date, '2026-12-14');
  assert.equal(first.endDate, '2026-12-16');
  const modified = updateOccurrence([repeated], { ...first, done: true });
  assert.equal(modified[0].exceptions['2026-12-14'].done, true);
  assert.equal('endDate' in modified[0].exceptions['2026-12-14'], false);
  assert.equal(expandEvents(modified, ['2026-12-16'])[0].done, true);
  assert.equal(expandEvents(modified, ['2026-12-21'])[0].done, false);
});
