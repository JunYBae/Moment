import test from 'node:test';
import assert from 'node:assert/strict';
import { widgetCalendar, widgetEvents } from './widget-data.mjs';

test('widget displays only today, including multi-day and recurring occurrences, in order', () => {
  const now = new Date(2026, 11, 10, 12);
  const events = [
    { id: 'inbox', title: 'Inbox', date: null },
    { id: 'tomorrow', title: 'Tomorrow', date: '2026-12-11', start: '09:00', end: '10:00' },
    { id: 'later', title: 'Later', date: '2026-12-10', start: '13:00', end: '14:00', color: 'blue', done: true },
    { id: 'all', title: 'All day', date: '2026-12-09', endDate: '2026-12-11', allDay: true },
    { id: 'repeat', title: 'Daily', date: '2026-12-08', start: '09:00', end: '10:00', recurrence: { unit: 'day', interval: 1 } },
  ];
  const result = widgetEvents(events, [{ id: 'blue', color: '#123abc' }], now);
  assert.deepEqual(result.map((item) => item.title), ['All day', 'Daily', 'Later']);
  assert.equal(result[2].color, '#123abc');
  assert.equal(result[2].done, true);
  assert.equal(result[0].allDay, true);
});

test('calendar contains six weeks with correct recurring and multi-day events', () => {
  const now = new Date(2026, 11, 10, 12);
  const events = [
    { id: 'all', title: 'All day', date: '2026-12-09', endDate: '2026-12-11', allDay: true },
    { id: 'repeat', title: 'Daily', date: '2026-12-08', start: '09:00', end: '10:00', recurrence: { unit: 'day', interval: 1 } },
  ];
  const month = widgetCalendar(events, [], now);
  assert.equal(month.year, 2026);
  assert.equal(month.month, 12);
  assert.equal(month.days.length, 42);
  assert.equal(month.days[0].date, '2026-11-29');
  assert.deepEqual(month.days.find((day) => day.date === '2026-12-10').events.map((event) => event.title), ['All day', 'Daily']);
  assert.deepEqual(month.days.find((day) => day.date === '2026-12-12').events.map((event) => event.title), ['Daily']);
  const next = widgetCalendar(events, [], now, 1);
  assert.equal(next.year, 2027);
  assert.equal(next.month, 1);
});

test('calendar lays out continuous all-day bars and clips them at week boundaries', () => {
  const events = [
    { id: 'long', title: 'Trip', date: '2026-12-05', endDate: '2026-12-08', allDay: true, color: 'blue' },
    { id: 'overlap', title: 'Holiday', date: '2026-12-07', endDate: '2026-12-09', allDay: true },
  ];
  const month = widgetCalendar(events, [{ id: 'blue', color: '#123abc' }], new Date(2026, 11, 10, 12));
  assert.deepEqual(month.weeks[0].map(({ start, end, lane }) => [start, end, lane]), [[6, 6, 0]]);
  assert.deepEqual(month.weeks[1].map(({ start, end, lane }) => [start, end, lane]), [[0, 2, 0], [1, 3, 1]]);
  assert.equal(month.weeks[1][0].event.color, '#123abc');
});
