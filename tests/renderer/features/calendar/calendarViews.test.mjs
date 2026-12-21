import test from 'node:test';
import assert from 'node:assert/strict';
import { keyOf } from '../../../../src/renderer/shared/date.mjs';
import { CALENDAR_VIEWS, daysForView, moveAnchor } from '../../../../src/renderer/features/calendar/calendarViews.mjs';

test('the calendar starts weeks on Sunday and the monthly view shares a six-week grid', () => {
  const anchor = new Date(2026, 11, 10, 16);
  const week = daysForView(anchor, '주간').map(keyOf);
  const month = daysForView(anchor, '월간').map(keyOf);
  assert.deepEqual(week, ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']);
  assert.deepEqual(daysForView(anchor, '작업주').map(keyOf), ['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11']);
  assert.equal(month.length, 42);
  assert.equal(month[0], '2026-11-29');
  assert.equal(month.at(-1), '2027-01-09');
});

test('calendar navigation advances the selected period across year boundaries', () => {
  const anchor = new Date(2026, 11, 31, 16);
  assert.equal(keyOf(moveAnchor(anchor, '주간', 1)), '2027-01-07');
  assert.equal(keyOf(moveAnchor(anchor, '월간', 1)), '2027-01-01');
  assert.equal(keyOf(moveAnchor(anchor, '작업주', -1)), '2026-12-24');
});

test('workweek uses the Monday before a weekend and navigates full weeks',()=>{
  assert.deepEqual(CALENDAR_VIEWS,['1일','작업주','주간','월간']);
  for(const day of [2,3]){
    const anchor=new Date(2027,0,day);
    assert.deepEqual(daysForView(anchor,'작업주').map(keyOf),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01']);
    assert.equal(keyOf(daysForView(moveAnchor(anchor,'작업주',1),'작업주')[0]),'2027-01-04');
    assert.deepEqual(daysForView(anchor,'1일').map(keyOf),[keyOf(anchor)]);
  }
});
