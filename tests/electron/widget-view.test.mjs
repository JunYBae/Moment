import '../../src/electron/language.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { widgetCalendar, widgetEvents } from '../../src/electron/widget-data.mjs';

class Element {
  constructor() { this.children = []; this.attributes = {}; this.dataset = {}; this.style = { setProperty(name, value) { this[name] = value; } }; this.handlers = {}; this.textContent = ''; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
}

function createWidget() {
  const elements = Object.fromEntries(['timeline','workweek','week','month-view','pin','fold','favorites','shade','opacity-panel','opacity','percent','done','switch','today','progress','remaining','quick','date', 'count', 'events', 'calendar', 'calendar-days', 'list-title', 'title', 'month', 'open', 'hide', 'previous-month', 'next-month'].map((id) => [id, new Element()]));
  elements['calendar-days'].clientHeight = 330;
  const document = { documentElement: new Element(), querySelector: (selector) => elements[selector.slice(1)], createElement: () => new Element() };
  let onUpdate, controls, change;
  let monthStep;
  let action;
  const window = { desktopWidget: { onControls: cb => { controls = cb; }, control: (...args) => { change = args; }, action: value=>{action=value}, onUpdate: (callback) => { onUpdate = callback; }, open() {}, hide() {}, changeMonth: (step) => { monthStep = step; } } };
  runInNewContext(readFileSync(new URL('../../src/electron/widget.js', import.meta.url), 'utf8'), { document, window, Date, Intl, MomentLanguage:globalThis.MomentLanguage });
  return { elements, document, controls, onUpdate,
    get change(){ return change; }, get monthStep(){ return monthStep; }, get action(){ return action; } };
}

test('monthly widget renders event titles, all-day bars and the selected date details', () => {
  const widget = createWidget();
  const { elements, document, controls, onUpdate } = widget;
  controls({pinned:true, collapsed:true, opacity:70, upward:true});
  assert.equal(document.documentElement.dataset.upward, 'true');
  assert.equal(elements.pin.attributes['aria-pressed'], 'true');
  assert.equal(elements.fold.attributes['aria-expanded'], 'false');
  assert.equal(elements.fold.title, '위젯 펼치기');
  assert.equal(elements.percent.textContent, '70%');
  elements.fold.handlers.click();
  assert.deepEqual(widget.change, ['collapsed',false]);
  elements.pin.handlers.click();
  assert.deepEqual(widget.change, ['pinned',false]);
  elements.opacity.value='52';
  elements.opacity.handlers.input();
  assert.deepEqual(widget.change, ['opacity',52]);
  controls({pinned:false, collapsed:false, opacity:100, upward:false, monthDots:false});
  assert.equal(document.documentElement.dataset.upward, 'false');
  assert.equal(elements.fold.title, '위젯 접기');
  const now = new Date(2026, 11, 10, 12);
  const events = [
    { id: 'all', title: '휴가', date: '2026-12-09', endDate: '2026-12-11', allDay: true },
    { id: 'meeting', title: '회의', date: '2026-12-10', start: '09:00', end: '10:00' },
    { id: 'review', title: '검토', date: '2026-12-10', start: '11:00', end: '12:00' },
  ];
  onUpdate({ date: now.toISOString(), layout: 'calendar', theme: 'dark', events: widgetEvents(events, [], now), calendar: widgetCalendar(events, [], now) });
  const day = elements['calendar-days'].children.find((item) => item.attributes['aria-label']?.startsWith('2026-12-10'));
  assert.equal(day.children[1].children[0].textContent, '회의');
  assert.equal(day.children[1].children[1].textContent, '+1');
  assert.ok(elements['calendar-days'].children.some((layer) => layer.className === 'month-bars' && layer.children.some((bar) => bar.textContent === '휴가')));
  assert.equal(elements.events.children.length, 3);
  const nextDay = elements['calendar-days'].children.find((item) => item.attributes['aria-label']?.startsWith('2026-12-11'));
  nextDay.handlers.click();
  assert.equal(elements['list-title'].textContent, '12월 11일 일정');
  assert.equal(elements.events.children.length, 1);
  elements.events.children[0].children[2].handlers.click();
  assert.equal(widget.action.type,'toggle');
  assert.equal(widget.action.date,'2026-12-11');
  elements.quick.handlers.click();
  assert.equal(widget.action.type,'create');
  assert.equal(widget.action.title,undefined);
  assert.equal(widget.action.date,'2026-12-11');
  elements['next-month'].handlers.click();
  assert.equal(widget.monthStep, 1);
  elements.today.handlers.click();
  assert.equal(widget.monthStep,0);
  elements.switch.handlers.click();
  assert.equal(widget.action.type,'layout');
  elements.events.children[0].children[1].handlers.click();
  assert.equal(widget.action.type,'detail');
  assert.equal(widget.action.id,'all');

  const dates = () => elements['calendar-days'].children.filter(cell => cell.className.startsWith('month-cell'));
  elements.workweek.handlers.click();
  assert.deepEqual(dates().map(cell => cell.dataset.focus),['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11']);
  const workBar = elements['calendar-days'].children.at(-1).children[0];
  assert.equal(workBar.style.gridColumn,'3 / 6');
  elements.week.handlers.click();
  assert.equal(dates().length,7);
  assert.equal(dates()[0].dataset.focus,'2026-12-06');
  elements['next-month'].handlers.click();
  assert.equal(dates()[0].dataset.focus,'2026-12-13');
  elements['previous-month'].handlers.click();
  assert.equal(dates()[0].dataset.focus,'2026-12-06');
  elements['month-view'].handlers.click();
  assert.equal(dates().length,35);

  const tasks = [
    {id:'late',title:'정산',date:'2027-02-01',start:'13:00',end:'15:00',due:'2026-12-09'},
    {id:'todo',title:'제출',date:null,due:'2026-12-10',done:true},
  ];
  onUpdate({date:now.toISOString(),layout:'list',theme:'dark',events:widgetEvents(tasks,[],now)});
  assert.equal(elements.count.textContent,'1 / 2 완료');
  const late = elements.events.children[0];
  assert.equal(late.children[1].children[1].textContent,'마감 지남 · 2026-12-09');
  assert.equal(late.className,'event');
  for (const [type,button] of [['toggle',late.children[2]],['detail',late.children[1]],['context',late]]) {
    button.handlers[type==='context'?'contextmenu':'click']({preventDefault(){}});
    assert.equal(widget.action.type,type);
    assert.equal(widget.action.date,'2027-02-01');
    assert.equal(widget.action.id,'late');
  }
  elements.remaining.handlers.click();
  assert.equal(elements.events.children.length,1);
  elements.remaining.handlers.click();
  assert.equal(elements.events.children.length,2);

  const mixed = [
    {id:'later',title:'보고',date:'2026-12-10',due:'2026-12-10',start:'17:00',end:'18:00'},
    {id:'first',title:'회의',date:'2026-12-10',start:'13:00',end:'14:00'},
    ...tasks,
  ];
  for (const layout of ['list','calendar']) {
    const showMixed = items => onUpdate({date:now.toISOString(),layout,theme:'dark',
      events:widgetEvents(items,[],now),calendar:widgetCalendar(items,[],now)});
    showMixed(mixed);
    assert.equal(elements['list-title'].textContent, '오늘의 일정 · 마감');
    const next = () => elements.events.children.filter(row=>row.className==='event next')
      .map(row=>row.children[1].dataset.focus);
    assert.deepEqual(next(),['detail-first'],layout+' should highlight the earliest upcoming time');
    assert.equal(elements.count.textContent,'1 / 4 완료');
    showMixed(mixed.map(e=>['first','late'].includes(e.id)?{...e,done:true}:e));
    assert.deepEqual(next(),['detail-later']);
    assert.equal(elements.count.textContent,'2 / 3 완료');
    assert.ok(!elements.events.children.some(row=>row.children[1].dataset.focus==='detail-late'));
  }

  const sunday = new Date(2026,1,1,12);
  const show = offset => onUpdate({date:sunday.toISOString(), layout:'calendar', theme:'light',
    calendar:widgetCalendar([], [], sunday, offset)});
  show(0);
  elements.workweek.handlers.click();
  assert.equal(widget.monthStep,-1);
  show(-1);
  assert.equal(dates()[0].dataset.focus,'2026-01-26');
  assert.equal(dates().at(-1).dataset.focus,'2026-01-30');
});

function agendaFixture() {
  const {elements, onUpdate} = createWidget();
  return {
    elements,
    show(items, layout='calendar', now=new Date(2026,11,10,12)) {
      onUpdate({layout,theme:'dark',date:now.toISOString(),events:widgetEvents(items,[],now),
        calendar:layout==='calendar' ? widgetCalendar(items,[],now) : null});
    },
    select(date) {
      const cell=elements['calendar-days'].children.find(el=>el.dataset.focus===date);
      assert.ok(cell,date+' should be selectable');
      cell.handlers.click();
    },
    check(title, count) {
      assert.equal(elements['list-title'].textContent,title);
      assert.equal(elements.count.textContent,count+' 완료');
    },
  };
}

for (const layout of ['list','calendar']) {
  test('widget deadline title: '+layout+' updates after adding, hiding, rescheduling and removing the last deadline',()=>{
    const {show,check,elements}=agendaFixture();
    const todo={id:'t',title:'제출',date:null,due:'2026-12-10'};
    show([],layout);
    check('오늘의 일정','0 / 0');
    show([todo],layout);
    check('오늘의 일정 · 마감','0 / 1');
    show([{...todo,done:true}],layout);
    elements.remaining.handlers.click();
    check('오늘의 일정 · 마감','1 / 1');
    assert.equal(elements.events.children[0].textContent,'모두 완료했어요.');
    elements.remaining.handlers.click();
    assert.equal(elements.events.children[0].children[1].children[1].textContent,'오늘 마감 · 완료');
    show([{...todo,due:'2026-12-11'}],layout);
    check('오늘의 일정','0 / 0');
    show([{...todo,due:'2026-12-09'}],layout);
    check('오늘의 일정 · 마감','0 / 1');
    show([],layout);
    check('오늘의 일정','0 / 0');
  });

  test('widget deadline title: '+layout+' rolls unfinished items over at New Year midnight',()=>{
    const {show,check,elements}=agendaFixture();
    const todo={id:'late',title:'정산',date:null,due:'2026-12-31'};
    const done={...todo,id:'done',done:true};
    const before=new Date(2026,11,31,23,59);
    const after=new Date(2027,0,1,0,0);
    show([todo,done],layout,before);
    check('오늘의 일정 · 마감','1 / 2');
    show([todo,done],layout,after);
    check('오늘의 일정 · 마감','0 / 1');
    assert.equal(elements.events.children[0].children[1].children[1].textContent,'마감 지남 · 2026-12-31');
    show([{...todo,done:true},done],layout,after);
    check('오늘의 일정','0 / 0');
  });
}

test('widget deadline title: selected date follows edits, view changes and return to today',()=>{
  const {show,select,check,elements}=agendaFixture();
  const task={id:'a',title:'발표',date:'2026-12-10',allDay:true,due:'2026-12-11'};
  show([task]);
  check('오늘의 일정','0 / 1');
  select('2026-12-11');
  check('12월 11일 일정 · 마감','0 / 1');
  for (const view of ['week','workweek','month-view']) {
    elements[view].handlers.click();
    check('12월 11일 일정 · 마감','0 / 1');
  }
  show([{...task,due:null}]);
  check('12월 11일 일정','0 / 0');
  show([task]);
  check('12월 11일 일정 · 마감','0 / 1');
  elements.today.handlers.click();
  show([task]);
  check('오늘의 일정','0 / 1');
});

test('widget deadline title: overdue scheduled item remains as a completed event after its badge clears',()=>{
  const {show,check,select,elements}=agendaFixture();
  const item={id:'one',title:'검토',date:'2026-12-10',due:'2026-12-09',start:'11:00',end:'12:00'};
  show([item]);
  check('오늘의 일정 · 마감','0 / 1');
  assert.equal(elements.events.children.length,1);
  show([{...item,done:true}]);
  check('오늘의 일정','1 / 1');
  select(item.due);
  check('12월 9일 일정 · 마감','1 / 1');
  assert.equal(elements.events.children[0].children[1].children[1].textContent,'마감일 · 완료');
});

test('monthly landscape follows the viewed month through every season and year rollover',()=>{
  const {elements,onUpdate}=createWidget();
  const now=new Date(2026,11,17,12);
  const expected=['winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter','winter'];
  for (let offset=-10;offset<=1;offset++){
    onUpdate({layout:'calendar',date:now.toISOString(),theme:'light',calendar:widgetCalendar([],[],now,offset)});
    assert.equal(elements.calendar.dataset.season,expected[offset+10],'offset '+offset);
  }
});

test('week banner follows a selected day across a season boundary',()=>{
  const {elements,onUpdate}=createWidget();
  const now=new Date(2026,7,31,12);
  onUpdate({layout:'calendar',date:now.toISOString(),theme:'dark',calendar:widgetCalendar([],[],now,0)});
  assert.equal(elements.calendar.dataset.season,'summer');
  elements.week.handlers.click();
  elements['calendar-days'].children.find(day=>day.dataset.focus==='2026-09-01').handlers.click();
  assert.equal(elements.calendar.dataset.season,'autumn');
  elements.workweek.handlers.click();
  assert.equal(elements.calendar.dataset.season,'autumn');
});

test('all widget themes follow the displayed month',()=>{
  for(const palette of ['light','dark','ocean','forest','sand']) {
    const {elements,onUpdate}=createWidget();
    const now=new Date(2026,11,17,12);
    for (const [offset,season] of [[0,'winter'],[3,'spring'],[6,'summer'],[9,'autumn']]) {
      onUpdate({layout:'calendar',theme:['light','sand'].includes(palette)?'light':'dark',palette,date:now.toISOString(),calendar:widgetCalendar([],[],now,offset)});
      assert.equal(elements.calendar.dataset.season,season);
    }
  }
});
