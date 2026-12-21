import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardEvents } from '../../../../src/renderer/features/home/dashboard.mjs';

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

test('반복에서 분리된 TODO와 마감은 기간 밖 회차도 한 번씩만 센다', () => {
  const today = '2026-12-15';
  const events = [{
    id: 'daily', date: '2026-11-01', recurrence: { unit: 'day' },
    exceptions: {
      '2026-11-01': { date: null, due: '2026-12-14' },
      '2026-12-13': { date: null, done: true, due: today },
      '2026-12-14': { deleted: true, due: today },
      '2026-12-15': { date: null, due: today },
      '2026-12-16': { date: null, due: '2026-12-17' },
    },
  }];
  const result = dashboardEvents(events, today);
  assert.equal(result.todo, 3);
  assert.equal(result.pendingToday, 0);
  assert.deepEqual(result.remaining.map(item => item.occurrenceDate), ['2026-11-01', today]);
  assert.equal(result.upcoming[0].date, '2026-12-17');
});

test('특정 회차의 마감은 작업일과 별개이며 반복 원본의 마감을 모든 회차로 복제하지 않는다', () => {
  const today = '2026-12-15';
  const { remaining, upcoming } = dashboardEvents([{
    id: 'series', date: '2026-11-01', recurrence: { unit: 'day' }, due: '2026-11-02',
    exceptions: {
      '2026-11-03': { due: '2026-12-14' },
      '2026-12-15': { due: today },
      '2026-12-17': { due: today },
    },
  }], today);
  assert.deepEqual(remaining.map(item => item.occurrenceDate), ['2026-11-03', today, '2026-12-17']);
  assert.ok(upcoming.some(item => item.occurrenceDate === '2026-12-17'));
});
