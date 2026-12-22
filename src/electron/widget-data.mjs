import { categoryVisibility } from '../renderer/features/events/categoryVisibility.mjs';
import { deadlineEvents, expandEvents } from '../renderer/features/events/recurrence.mjs';
import { occursOn } from '../renderer/features/events/dateRange.mjs';
import { layoutEvents, toMinutes } from '../renderer/features/calendar/dragTime.mjs';
import { layoutAllDay } from '../renderer/features/calendar/allDayLayout.mjs';
import { keyOf, monthGridDates } from '../renderer/shared/date.mjs';

function eventsOnDate(events, date) {
  return events.filter((event) => event.date && occursOn(event, date))
    .sort((a, b) => Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || (a.start || '').localeCompare(b.start || '') || a.title.localeCompare(b.title, 'ko'));
}

function formatEvent(event, colors) {
  return { id: event.id, title: event.title, start: event.start, end: event.end, allDay: Boolean(event.allDay), done: Boolean(event.done), color: colors.get(event.color) || colors.get('violet') || '#c5a8ed' };
}

function calendarEvents(events, colors, date) {
  const source = eventsOnDate(events, date);
  const items = source.map(event => formatEvent(event, colors));
  const segments = [];
  for (const [index, item] of source.entries()) {
    if (item.allDay || !item.start || !item.end) continue;
    const start = item.date < date ? '00:00' : item.start;
    const end = item.endDate > date ? '24:00' : item.end;
    if (toMinutes(end) > toMinutes(start)) segments.push({id:index, start, end});
  }
  const layout = layoutEvents(segments);
  for (const {id, start, end} of segments) {
    items[id].slot = {start, end, top:toMinutes(start), duration:toMinutes(end)-toMinutes(start), ...layout.get(id)};
  }
  return items;
}

function categoryColors(categories) {
  return new Map((Array.isArray(categories) ? categories : []).filter((item) => item && typeof item.id === 'string' && /^#[0-9a-f]{6}$/i.test(item.color)).map((item) => [item.id, item.color]));
}

function agendaSource(events, keys, today, colors, categories) {
  const visible = categoryVisibility(categories);
  const dates = new Set(keys);
  const include = item => item.due && (dates.has(item.due) ||
    (dates.has(today) && item.due < today && !item.done));
  const expanded = visible(expandEvents(events, keys, include));
  const deadlines = new Map();
  function add(date, item) {
    if (!dates.has(date)) return;
    if (!deadlines.has(date)) deadlines.set(date, []);
    deadlines.get(date).push(item);
  }
  for (const item of visible(deadlineEvents(events, expanded, include))) {
    add(item.due, item);
    if (item.due < today && !item.done) add(today, item);
  }
  function agenda(date, schedule) {
    if (!deadlines.has(date)) return schedule;
    const scheduled = new Map(schedule.map(item => [item.id, item]));
    const due = deadlines.get(date).sort((a,b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title,'ko'));
    const rows = due.map(item => {
      const entry = scheduled.get(item.id);
      scheduled.delete(item.id);
      // Resolve edit/toggle against the scheduled occurrence, even outside this month.
      return { ...(entry || formatEvent(item, colors)), due:item.due, deadlineOnly:!entry,
        actionDate:entry ? date : item.date || date };
    });
    return [...rows, ...scheduled.values()];
  }
  return { expanded, agenda };
}

export function widgetEvents(events, categories, now = new Date()) {
  const date = keyOf(now);
  const colors = categoryColors(categories);
  const {expanded, agenda} = agendaSource(Array.isArray(events) ? events : [], [date], date, colors, categories);
  return agenda(date, eventsOnDate(expanded,date).map(event => formatEvent(event, colors)));
}

export function widgetCalendar(events, categories, now = new Date(), offset = 0) {
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const dates = monthGridDates(first);
  const keys = dates.map(keyOf);
  const colors = categoryColors(categories);
  const {expanded, agenda} = agendaSource(Array.isArray(events) ? events : [], keys, keyOf(now), colors, categories);
  const allDay = expanded.filter((event) => event.allDay);
  const weeks = Array.from({ length: 6 }, (_, index) =>
    layoutAllDay(allDay, keys.slice(index * 7, index * 7 + 7)).map(({ start, end, lane, event }) => ({
      start, end, lane, event: formatEvent(event, colors),
    })),
  );
  const days = dates.map((date, index) => {
    const key = keys[index];
    const events = calendarEvents(expanded, colors, key);
    const rows = agenda(key, events);
    return { date:key, day:date.getDate(), currentMonth:date.getMonth() === first.getMonth(),
      events, ...(rows !== events ? {agenda:rows} : {}) };
  });
  return { year:first.getFullYear(), month:first.getMonth()+1, weeks, days };
}
