import test from 'node:test';
import assert from 'node:assert/strict';
import { allDayBars, layoutAllDay } from '../../../../src/renderer/features/calendar/allDayLayout.mjs';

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

test('Outlook bars stop at the sync window without changing original dates',()=>{
  const event={date:dates[0],endDate:dates[6],outlookWindow:{from:dates[1],through:dates[5]}};
  const [bar]=layoutAllDay([event],dates);
  assert.deepEqual([bar.start,bar.end,bar.event.date],[1,5,dates[0]]);
});

test('all-day resize preview replaces only the edited bar across week boundaries', () => {
  const event = {id:'a',title:'Trip',date:dates[5],allDay:true};
  const other = {...event,id:'b'};
  const preview = {...event,endDate:'2026-12-14'};
  const bars = allDayBars([event,other],{active:true,allDayEdge:'end',event,preview});
  assert.equal(bars.length,2);
  assert.equal(bars[1],other);
  assert.equal(layoutAllDay(bars,dates)[0].end,6);
  const next = layoutAllDay(bars,['2026-12-13','2026-12-14','2026-12-15']);
  assert.equal(next.length,1);
  assert.equal(next[0].event.isPreview,true);
  assert.equal(next[0].end,1);
});
