import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardEvents } from './dashboard.mjs';

test('오늘 마감과 연속 일정은 중복 없이 표시하고 완료된 TODO는 제외한다', () => {
  const { remaining, todo, week, pendingToday } = dashboardEvents([
    { id: 'span', date: '2026-12-12', allDay: true, endDate: '2026-12-15', due: '2026-12-14' },
    { id: 'late', date: null, due: '2026-12-10' },
    { id: 'done', date: null, done: true },
    { id: 'sunday', date: '2026-12-13', done: true },
  ], '2026-12-14');
  assert.deepEqual(remaining.map(item => item.id), ['late', 'span']);
  assert.equal(todo, 1);
  assert.equal(pendingToday, 1);
  assert.equal(week.length, 2);
});

test('다가오는 일정은 내일부터 30일간 미완료 회차만 포함한다', () => {
  const { upcoming } = dashboardEvents([
    { id: 'series', date: '2026-12-14', recurrence: { unit: 'day', until: '2026-12-16' },
      exceptions: { '2026-12-15': { done: true } } },
    { id: 'end', date: '2027-01-13' },
    { id: 'outside', date: '2027-01-14' },
  ], '2026-12-14');
  assert.deepEqual(upcoming.map(item => item.date), ['2026-12-16', '2027-01-13']);
});
