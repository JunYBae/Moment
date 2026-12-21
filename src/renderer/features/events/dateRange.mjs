const DAY = 86400000;
export function dateNumber(date) {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}
export function shiftDate(date, days) {
  return new Date(dateNumber(date) + days * DAY).toISOString().slice(0, 10);
}
export function daysBetween(start, end) {
  return Math.round((dateNumber(end) - dateNumber(start)) / DAY);
}
export function allDayLength(event) {
  if (!event.allDay || !event.date) return 0;
  return Math.max(0, daysBetween(event.date, event.endDate || event.date));
}
export function occursOn(event, date) {
  if (event.outlookWindow && (date < event.outlookWindow.from || date > event.outlookWindow.through)) return false;
  if (event.outlook && !event.allDay && event.endDate) {
    return event.date <= date && (date < event.endDate || (date === event.endDate && event.end !== '00:00'));
  }
  return Boolean(event.date && event.date <= date && (event.allDay ? (event.endDate || event.date) >= date : event.date === date));
}
