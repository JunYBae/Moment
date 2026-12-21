import test from 'node:test';
import assert from 'node:assert/strict';
import { expandEvents, matchesRecurrence, outlookWindowEvents, updateOccurrence } from '../../../../src/renderer/features/events/recurrence.mjs';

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

test('Outlook window rolls over New Year and includes moved exceptions from older series',()=>{
  const daily = {id:'repeat',outlook:true,date:'2020-01-01',recurrence:{unit:'day'},start:'10:00',end:'11:00'};
  const dates=['2026-12-01','2026-12-02','2026-12-17','2027-01-01','2027-01-02'];
  const visible=today=>expandEvents(outlookWindowEvents([daily],today),dates).map(e=>e.date);
  assert.deepEqual(visible('2026-12-17'),dates.slice(1,4));
  assert.deepEqual(visible('2026-12-18'),dates.slice(2));
  const moved={...daily,recurrence:{unit:'day',until:'2020-01-02'},exceptions:{'2020-01-02':{date:'2026-12-17'}}};
  const [event]=expandEvents(outlookWindowEvents([moved],'2026-12-17'),dates);
  assert.equal(event.occurrenceDate,'2020-01-02');
  assert.equal(event.date,'2026-12-17');
});

test('Outlook window includes ongoing events and excludes midnight endings and later starts',()=>{
  const overnight={id:'overlap',outlook:true,date:'2026-12-01',endDate:'2026-12-02',start:'23:00',end:'01:00'};
  const events=outlookWindowEvents([overnight,{...overnight,id:'midnight',end:'00:00'},
    {...overnight,id:'after',date:'2027-01-02',endDate:'2027-01-03'}],'2026-12-17');
  assert.deepEqual(events.map(e=>e.id),['overlap']);
  assert.equal(expandEvents(events,['2026-12-01']).length,0);
});

test('Outlook leap-day window contains exactly 31 dates, including both ends', () => {
  const daily = { ...series, outlook:true, date:'2020-01-01', recurrence:{unit:'day'} };
  const days = Array.from({length:33}, (_,i) => new Date(Date.UTC(2028,1,13+i)).toISOString().slice(0,10));
  const scoped = outlookWindowEvents([daily], '2028-02-29');
  const dates = expandEvents(scoped, days).map(item => item.date);
  assert.deepEqual(dates, days.slice(1,-1));
  assert.equal(dates[0], '2028-02-14');
  assert.equal(dates.at(-1), '2028-03-15');
  assert.equal(expandEvents([daily],days).length,33);
});

test('Outlook series moved out, canceled or moved in keeps only the incoming occurrence', () => {
  const event = {...series, outlook:true, date:'2026-11-01', recurrence:{unit:'day'}, exceptions:{
    '2026-12-02':{date:'2026-12-01'}, '2026-12-03':{deleted:true},
    '2027-01-02':{date:'2027-01-01',done:true}, '2027-01-01':{date:'2027-01-04'}
  }};
  const days = ['2026-12-01','2026-12-02','2026-12-03','2027-01-01','2027-01-02','2027-01-04'];
  const result = expandEvents(outlookWindowEvents([event],'2026-12-17'),days);
  assert.deepEqual(result.map(e=>[e.date,e.occurrenceDate,e.done]),[['2027-01-01','2027-01-02',true]]);
});

test('Outlook overnight recurrence starting before the window still covers the first morning', () => {
  const event = {...series, outlook:true, date:'2026-11-24', endDate:'2026-11-25',
    start:'23:30', end:'00:30', recurrence:{unit:'week',weekdays:[2],until:'2026-12-01'}};
  const scoped = outlookWindowEvents([event],'2026-12-17');
  assert.equal(expandEvents(scoped,['2026-12-02'])[0].occurrenceDate,'2026-12-01');
  assert.equal(expandEvents(scoped,['2026-12-01']).length,0);
  assert.equal(outlookWindowEvents([{...event,end:'00:00'}],'2026-12-17').length,0);
});
