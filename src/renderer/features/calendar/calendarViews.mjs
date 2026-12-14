import { monthGridDates, shift } from '../../shared/date.mjs';

const DAY_COUNTS = { '1일': 1, '작업주': 5, '주간': 7 };
export const CALENDAR_VIEWS = [...Object.keys(DAY_COUNTS), '월간'];

export function daysForView(anchor, view) {
  if (view === '월간') return monthGridDates(anchor);
  const base = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const offset = view === '작업주' ? -((base.getDay()+6)%7) : view === '주간' ? -base.getDay() : 0;
  return Array.from({ length: DAY_COUNTS[view] ?? 1 }, (_, index) => shift(base, offset + index));
}

export function moveAnchor(anchor, view, direction) {
  if (view === '월간') return new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1);
  return shift(anchor, direction * (view === '작업주' ? 7 : DAY_COUNTS[view] ?? 1));
}
