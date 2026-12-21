import { allDayLength, shiftDate } from '../events/dateRange.mjs';

export const toMinutes = (time) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};
export const toTime = (value) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export function moveToInbox(event) {
  return { ...event, date: null, start: null, end: null, ...(event.allDay ? { allDay: false, endDate: null } : {}) };
}
export function moveToAllDay(event, date) {
  return { ...event, date, endDate: shiftDate(date, allDayLength(event)), allDay: true, start: null, end: null };
}
export function resizeAllDay(event, edge, date) {
  if (!event.allDay || event.outlook || !date) return event;
  const end = event.endDate || event.date;
  const startDate = edge === 'start' ? (date > end ? end : date) : event.date;
  const endDate = edge === 'end' ? (date < event.date ? event.date : date) : end;
  if (startDate === event.date && endDate === end) return event;
  return { ...event, date:startDate, endDate };
}

export function moveTime(event, date, rawMinutes) {
  const duration = event.date && !event.allDay && event.start && event.end ? toMinutes(event.end) - toMinutes(event.start) : 60;
  const start = clamp(Math.round(rawMinutes / 15) * 15, 0, Math.floor((1439 - duration) / 15) * 15);
  return { ...event, date, start: toTime(start), end: toTime(start + duration), ...(event.allDay ? { allDay: false, endDate: null } : {}) };
}
export function resizeTime(event, rawMinutes) {
  const minEnd = Math.min(1439, toMinutes(event.start) + 15);
  const end = clamp(Math.round(rawMinutes / 15) * 15, minEnd, 1439);
  return { ...event, end: toTime(end) };
}
export function resizeStartTime(event, rawMinutes) {
  const maxStart = Math.max(0, toMinutes(event.end) - 15);
  const start = clamp(Math.round(rawMinutes / 15) * 15, 0, maxStart);
  return { ...event, start: toTime(start) };
}

// Treat the last minute of the day as the latest representable end time.
export function selectionTime(date, from, to) {
  const start = clamp(Math.floor(Math.min(from, to) / 15) * 15, 0, 1425);
  const end = clamp(Math.ceil(Math.max(from, to) / 15) * 15, Math.min(start + 15, 1439), 1439);
  return { date, start: toTime(start), end: toTime(end) };
}

export function layoutEvents(events) {
  const sorted = [...events].sort((a, b) => toMinutes(a.start) - toMinutes(b.start) || toMinutes(b.end) - toMinutes(a.end));
  const layout = new Map();
  let group = [];
  let groupEnd = -1;
  function flush() {
    const ends = [];
    const positions = group.map((event) => {
      const start = toMinutes(event.start);
      let column = ends.findIndex((end) => end <= start);
      if (column === -1) column = ends.length;
      ends[column] = toMinutes(event.end);
      return { event, column };
    });
    positions.forEach(({ event, column }) => layout.set(event.id, { column, columns: ends.length }));
    group = [];
  }
  for (const event of sorted) {
    const start = toMinutes(event.start);
    if (group.length && start >= groupEnd) flush();
    group.push(event);
    groupEnd = Math.max(group.length === 1 ? -1 : groupEnd, toMinutes(event.end));
  }
  if (group.length) flush();
  return layout;
}
