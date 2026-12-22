import test from 'node:test';
import assert from 'node:assert/strict';
import { widgetCalendar, widgetEvents } from '../../src/electron/widget-data.mjs';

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

test('widget time slots split overnight events and reuse overlapping columns', () => {
  const date = '2026-12-10';
  const result = widgetCalendar([
    {id:'night',outlook:true,title:'야간',date,endDate:'2026-12-11',start:'23:30',end:'01:15'},
    {id:'overlap',title:'회의',date,start:'23:45',end:'23:55'},
    {id:'all',title:'종일',date,allDay:true},
  ], [], new Date(2026,11,10));
  const slots = key => result.days.find(day => day.date === key).events.map(item => item.slot);
  const [all,night,meeting] = slots(date);
  assert.equal(all,undefined);
  assert.deepEqual(night,{start:'23:30',end:'24:00',top:1410,duration:30,column:0,columns:2});
  assert.equal(meeting.column,1);
  assert.deepEqual(slots('2026-12-11')[0],{start:'00:00',end:'01:15',top:0,duration:75,column:0,columns:1});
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

test('Outlook widget clips recurring events and long all-day bars to the query window', () => {
  const range = {from:'2026-12-02',through:'2027-01-01'};
  const event = {id:'trip',title:'여행',date:'2026-11-20',endDate:'2027-01-08',allDay:true,
    outlook:true,outlookWindow:range};
  const daily = {...event,id:'daily',title:'회의',date:'2025-01-01',endDate:null,
    allDay:false,start:'10:00',end:'11:00',recurrence:{unit:'day'}};
  const result = widgetCalendar([event,daily],[],new Date(2026,11,17,12));
  const visible = result.days.filter(day=>day.events.length);
  assert.equal(visible.length,31);
  assert.equal(visible[0].date,range.from);
  assert.equal(visible.at(-1).date,range.through);
  assert.ok(visible.every(day=>day.events.length===2));
  assert.equal(result.weeks.flat().reduce((sum,bar)=>sum+bar.end-bar.start+1,0),31);
});

test('widget merges deadlines once and keeps overdue unfinished tasks only on today and their due date',()=>{
  const now = new Date(2026,11,10,12);
  const events = [
    {id:'late',title:'Late',date:null,due:'2026-12-09'},
    {id:'past',title:'Done',date:null,due:'2026-12-09',done:true},
    {id:'todo',title:'Todo',date:null,due:'2026-12-10',done:true},
    {id:'both',title:'Both',date:'2026-12-09',endDate:'2026-12-10',allDay:true,due:'2026-12-10'},
    {id:'future',title:'Future',date:null,due:'2026-12-11'},
  ];
  const rows = widgetEvents(events,[],now);
  assert.deepEqual(rows.map(e=>e.id),['late','both','todo']);
  assert.equal(rows[1].deadlineOnly,false);
  assert.equal(rows[2].done,true);
  const model = widgetCalendar(events,[],now);
  const day = n=>model.days.find(d=>d.date==='2026-12-'+n);
  assert.deepEqual(day(10).agenda,rows);
  assert.deepEqual(day(10).events.map(e=>e.id),['both']);
  assert.deepEqual(day(11).agenda.map(e=>e.id),['future']);
  assert.equal(day(11).events.length,0);
  assert.equal(day(12).agenda,undefined);
  assert.deepEqual(widgetEvents(events,[],new Date(2026,11,11)).map(e=>e.id),['late','both','future']);
});

test('widget deadlines respect detached and deleted exceptions without creating phantom time slots',()=>{
  const now = new Date(2026,11,10,12);
  const due='2026-12-10';
  const events=[{id:'series',title:'Series',date:'2026-10-01',start:'12:00',end:'13:00',
    due,recurrence:{unit:'day'},exceptions:{
      '2026-10-01':{date:'2027-02-14',due},
      '2026-10-02':{date:null,due},
      '2026-10-03':{deleted:true,due},
    }}];
  const day=widgetCalendar(events,[],now).days.find(d=>d.date===due);
  assert.deepEqual(day.agenda.map(e=>e.id),['series::2026-10-01','series::2026-10-02','series::2026-12-10']);
  assert.equal(day.agenda[0].actionDate,'2027-02-14');
  assert.equal(day.agenda[1].actionDate,due);
  assert.equal(day.agenda[2].due,undefined);
  assert.equal(day.events.length,1);
  assert.equal(day.events[0].slot.columns,1);
});

test('hidden categories exclude widget dates, bars, Outlook and overdue tasks without losing source items',()=>{
  const date='2026-12-10', now=new Date(2026,11,10,12);
  const categories=[{id:'work',hidden:true,color:'#334455'}];
  const events=[
    {id:'outlook',title:'Meeting',date,allDay:true,outlook:true,color:'work'},
    {id:'past',title:'Late',date:null,due:'2026-12-09',color:'work'},
    {id:'due',title:'Task',date:null,due:date,color:'work'},
    {id:'other',title:'Other',date,allDay:true}
  ];
  assert.deepEqual(widgetEvents(events,categories,now).map(e=>e.title),['Other']);
  const calendar=widgetCalendar(events,categories,now);
  assert.deepEqual(calendar.weeks.flat().map(b=>b.event.title),['Other']);
  const day=calendar.days.find(d=>d.date===date);
  assert.deepEqual((day.agenda||day.events).map(e=>e.title),['Other']);
  assert.equal(widgetEvents(events,[],now).length,4);
});

test('visibility follows each occurrence and the implicit default category',()=>{
  const date='2026-12-10', now=new Date(2026,11,10,12);
  const events=[
    {id:'a',date,title:'Revealed',allDay:true,recurrence:{unit:'day'},color:'work',exceptions:{[date]:{color:'blue'}}},
    {id:'b',date,title:'Hidden',allDay:true,recurrence:{unit:'day'},color:'blue',exceptions:{[date]:{color:'work'}}},
    {id:'c',date,title:'Default',allDay:true}
  ];
  const categories=[{id:'work',hidden:true},{id:'violet',hidden:true}];
  assert.deepEqual(widgetEvents(events,categories,now).map(e=>e.title),['Revealed']);
  assert.deepEqual(widgetEvents(events,categories,new Date(2026,11,11,12)).map(e=>e.title),['Hidden']);
});
