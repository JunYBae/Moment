import { occursOn } from '../events/dateRange.mjs';
import { expandEvents } from '../events/recurrence.mjs';

export function completedActivity(events, dates, today) {
  const counts = new Map();
  const pastDates = dates.filter((date) => date <= today);
  let total = 0;

  for (const event of expandEvents(events, dates)) {
    if (!event.done || !event.date) continue;
    const spansDays = event.allDay && event.endDate > event.date;
    const coveredDates = (spansDays ? dates : pastDates).filter((date) => occursOn(event, date));
    if (!coveredDates.length) continue;

    total++;
    for (const date of coveredDates) counts.set(date, (counts.get(date) || 0) + 1);
  }

  return { counts, total };
}
