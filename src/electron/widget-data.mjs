import { expandEvents } from '../renderer/features/events/recurrence.mjs';
import { occursOn } from '../renderer/features/events/dateRange.mjs';
import { layoutAllDay } from '../renderer/features/calendar/allDayLayout.mjs';
import { keyOf, monthGridDates } from '../renderer/shared/date.mjs';

function formatEvents(events, colors, date) {
  return events.filter((event) => event.date && occursOn(event, date))
    .sort((a, b) => Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || (a.start || '').localeCompare(b.start || '') || a.title.localeCompare(b.title, 'ko'))
    .map((event) => formatEvent(event, colors));
}

function formatEvent(event, colors) {
  return { id: event.id, title: event.title, start: event.start, end: event.end, allDay: Boolean(event.allDay), done: Boolean(event.done), color: colors.get(event.color) || colors.get('violet') || '#c5a8ed' };
}

function categoryColors(categories) {
  return new Map((Array.isArray(categories) ? categories : []).filter((item) => item && typeof item.id === 'string' && /^#[0-9a-f]{6}$/i.test(item.color)).map((item) => [item.id, item.color]));
}

export function widgetEvents(events, categories, now = new Date()) {
  const date = keyOf(now);
  return formatEvents(expandEvents(Array.isArray(events) ? events : [], [date]), categoryColors(categories), date);
}

export function widgetCalendar(events, categories, now = new Date(), offset = 0) {
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const dates = monthGridDates(first);
  const keys = dates.map(keyOf);
  const expanded = expandEvents(Array.isArray(events) ? events : [], keys);
  const colors = categoryColors(categories);
  const allDay = expanded.filter((event) => event.allDay);
  const weeks = Array.from({ length: 6 }, (_, index) =>
    layoutAllDay(allDay, keys.slice(index * 7, index * 7 + 7)).map(({ start, end, lane, event }) => ({
      start, end, lane, event: formatEvent(event, colors),
    })),
  );
  return { year: first.getFullYear(), month: first.getMonth() + 1, weeks, days: dates.map((date, index) => ({ date: keys[index], day: date.getDate(), currentMonth: date.getMonth() === first.getMonth(), events: formatEvents(expanded, colors, keys[index]) })) };
}
