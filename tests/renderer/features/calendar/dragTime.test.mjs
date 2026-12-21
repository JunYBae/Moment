import test from 'node:test';
import assert from 'node:assert/strict';
import { expandEvents, updateOccurrence } from '../../../../src/renderer/features/events/recurrence.mjs';
import { resizeAllDay, layoutEvents, moveTime, moveToAllDay, moveToInbox, resizeStartTime, resizeTime, selectionTime } from '../../../../src/renderer/features/calendar/dragTime.mjs';

test('an inbox task gets a one-hour schedule without losing its details', () => {
  const task = { id: '1', title: 'Task', note: 'Memo', date: null, start: null, end: null, done: true };
  assert.deepEqual(moveTime(task, '2026-12-10', 615), {
    ...task, date: '2026-12-10', start: '10:15', end: '11:15',
  });
});

test('moving to the inbox removes only scheduling fields', () => {
  const event = { id: '1', title: 'Task', note: 'Memo', date: '2026-12-10', start: '09:00', end: '10:00' };
  assert.deepEqual(moveToInbox(event), { ...event, date: null, start: null, end: null });
});

test('all-day events move between the all-day row, time grid and inbox', () => {
  const task = { id: '1', title: 'Task', date: null, start: null, end: null };
  const allDay = moveToAllDay(task, '2026-12-10');
  assert.deepEqual(allDay, { ...task, date: '2026-12-10', endDate: '2026-12-10', allDay: true });
  assert.deepEqual(moveTime(allDay, '2026-12-11', 615), { ...task, date: '2026-12-11', endDate: null, start: '10:15', end: '11:15', allDay: false });
  assert.deepEqual(moveToInbox(allDay), { ...task, endDate: null, allDay: false });
});

test('moving a multi-day event retains its inclusive duration', () => {
  const event = { date: '2026-12-30', endDate: '2027-01-02', allDay: true };
  const moved = moveToAllDay(event, '2027-02-27');
  assert.equal(moved.date, '2027-02-27');
  assert.equal(moved.endDate, '2027-03-02');
});

test('resizing and selection stay within the day and keep a positive duration', () => {
  const event = { start: '10:00', end: '11:00' };
  assert.equal(resizeStartTime(event, 1000).start, '10:45');
  assert.equal(resizeTime(event, 0).end, '10:15');
  assert.deepEqual(selectionTime('2026-12-10', 1439, 1440), { date: '2026-12-10', start: '23:45', end: '23:59' });
});

test('overlapping events are displayed in separate columns', () => {
  const events = [
    { id: 'a', start: '10:00', end: '11:00' },
    { id: 'b', start: '10:15', end: '11:15' },
    { id: 'c', start: '12:00', end: '13:00' },
  ];
  const layout = layoutEvents(events);
  assert.deepEqual(layout.get('a'), { column: 0, columns: 2 });
  assert.deepEqual(layout.get('b'), { column: 1, columns: 2 });
  assert.deepEqual(layout.get('c'), { column: 0, columns: 1 });
});

test('all-day resize anchors the opposite edge, including single days and leap days', () => {
  const one = {id:'a',date:'2028-02-29',allDay:true,done:true,note:'memo',color:'blue'};
  const left = resizeAllDay(one,'start','2027-12-31');
  assert.deepEqual(left,{...one,date:'2027-12-31',endDate:one.date});
  const right = resizeAllDay(one,'end','2028-03-02');
  assert.deepEqual(right,{...one,endDate:'2028-03-02'});
  assert.deepEqual(resizeAllDay(left,'start','2028-03-03'),{...one,endDate:one.date});
  assert.deepEqual(resizeAllDay(right,'end','2028-02-01'),{...one,endDate:one.date});
  for (const item of [one,{...one,outlook:true},{...one,allDay:false}]) {
    assert.equal(resizeAllDay(item,'end',item===one ? one.date : '2028-03-01'),item);
  }
});

test('all-day resize updates only the chosen recurring occurrence and keeps its completion', () => {
  const series = {id:'s',date:'2026-12-15',allDay:true,recurrence:{unit:'week'},
    exceptions:{'2026-12-22':{done:true}}};
  const [occurrence] = expandEvents([series],['2026-12-22']);
  const resized = resizeAllDay(resizeAllDay(occurrence,'start','2026-12-21'),'end','2026-12-24');
  const saved = updateOccurrence([series],resized);
  assert.deepEqual(expandEvents(saved,['2026-12-23','2026-12-29']).map(e=>[e.date,e.endDate,!!e.done]).sort(),
    [['2026-12-21','2026-12-24',true],['2026-12-29','2026-12-29',false]]);
});
