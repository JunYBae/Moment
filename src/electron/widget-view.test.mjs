import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { widgetCalendar, widgetEvents } from './widget-data.mjs';

class Element {
  constructor() { this.children = []; this.attributes = {}; this.dataset = {}; this.style = { setProperty(name, value) { this[name] = value; } }; this.handlers = {}; this.textContent = ''; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
}

test('monthly widget renders event titles, all-day bars and the selected date details', () => {
  const elements = Object.fromEntries(['switch','today','progress','remaining','quick','task','date', 'count', 'events', 'calendar', 'calendar-days', 'list-title', 'title', 'month', 'open', 'hide', 'previous-month', 'next-month'].map((id) => [id, new Element()]));
  const document = { documentElement: new Element(), querySelector: (selector) => elements[selector.slice(1)], createElement: () => new Element() };
  let onUpdate;
  let monthStep;
  let action;
  const window = { desktopWidget: { action: value=>{action=value}, onUpdate: (callback) => { onUpdate = callback; }, open() {}, hide() {}, changeMonth: (step) => { monthStep = step; } } };
  runInNewContext(readFileSync(new URL('./widget.js', import.meta.url), 'utf8'), { document, window, Date, Intl });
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
  assert.equal(action.type,'toggle');
  assert.equal(action.date,'2026-12-11');
  elements.task.value='추가';
  elements.quick.handlers.submit({preventDefault(){}});
  assert.equal(action.type,'add');
  assert.equal(action.title,'추가');
  assert.equal(action.date,'2026-12-11');
  elements['next-month'].handlers.click();
  assert.equal(monthStep, 1);
  elements.today.handlers.click();
  assert.equal(monthStep,0);
  elements.switch.handlers.click();
  assert.equal(action.type,'layout');
  elements.events.children[0].children[1].handlers.click();
  assert.equal(action.type,'detail');
  assert.equal(action.id,'all');
});
