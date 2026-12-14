import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutAllDay } from './allDayLayout.mjs';

const dates = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];

test('a multi-day event is a single bar spanning its inclusive dates', () => {
  const event = { id: 'a', title: 'Trip', date: '2026-12-07', endDate: '2026-12-10' };
  const [bar] = layoutAllDay([event], dates);
  assert.equal(bar.start, 1);
  assert.equal(bar.end, 4);
  assert.equal(bar.lane, 0);
});

test('overlapping bars get separate lanes and non-overlapping bars reuse them', () => {
  const events = [
    { id: 'a', title: 'A', date: '2026-12-06', endDate: '2026-12-08' },
    { id: 'b', title: 'B', date: '2026-12-08', endDate: '2026-12-10' },
    { id: 'c', title: 'C', date: '2026-12-09', endDate: '2026-12-11' },
  ];
  const bars = layoutAllDay(events, dates);
  assert.deepEqual(bars.map(({ event, lane }) => [event.id, lane]), [['a', 0], ['b', 1], ['c', 0]]);
});

test('a range crossing the visible week is clipped without changing its dates', () => {
  const event = { id: 'a', title: 'Trip', date: '2026-12-01', endDate: '2026-12-20' };
  const [bar] = layoutAllDay([event], dates);
  assert.equal(bar.start, 0);
  assert.equal(bar.end, 6);
  assert.equal(bar.event.endDate, '2026-12-20');
});
