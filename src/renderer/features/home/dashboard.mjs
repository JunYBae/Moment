import { keyOf, shift } from '../../shared/date.mjs';
import { expandEvents } from '../events/recurrence.mjs';
import { occursOn } from '../events/dateRange.mjs';

export function dashboardEvents(events, today) {
  const date = new Date(today + 'T12:00:00');
  const dates = Array.from({ length: 37 }, (_, i) => keyOf(shift(date, i - 6)));
  const schedule = expandEvents(events, dates).filter(item => item.date);
  const weekDates = dates.slice(6 - date.getDay(), 13 - date.getDay());
  const week = schedule.filter(item => weekDates.some(day => occursOn(item, day)));
  const due = events.filter(item => item.due && item.due <= today && !item.done && !item.recurrence);
  const pending = schedule.filter(item => !item.done && occursOn(item, today));
  const remaining = [...new Map([...due, ...pending].map(item => [item.id, item])).values()]
    .sort((a, b) => (a.due || 'z').localeCompare(b.due || 'z') ||
      Number(b.priority === '높음') - Number(a.priority === '높음') || (a.start || '').localeCompare(b.start || ''));
  const upcoming = schedule.filter(item => !item.done && item.date > today)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || ''));
  const todo = events.filter(item => !item.date && !item.done).length;
  return { week, remaining, upcoming, todo, pendingToday: pending.length };
}
