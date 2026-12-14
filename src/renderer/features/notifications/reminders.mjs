import { expandEvents } from '../events/recurrence.mjs';
import { keyOf, shift } from '../../shared/date.mjs';

export const REMINDER_LEAD_MS = 10 * 60 * 1000;
export const START_GRACE_MS = 60 * 1000;

function eventCandidates(events, now) {
  const keys = [shift(now, -1), now, shift(now, 1)].map(keyOf);
  return expandEvents(events, keys)
    .filter((event) => event.lead !== -1 && event.date && event.start && !event.allDay && !event.done)
    .map((event) => {
      const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(event.date);
      const time = /^(\d{2}):(\d{2})$/.exec(event.start);
      if (!date || !time) return null;
      const start = new Date(Number(date[1]), Number(date[2]) - 1, Number(date[3]), Number(time[1]), Number(time[2])).getTime();
      const parts = [event.id, event.date, event.start];
      if ((event.lead ?? 10) !== 10) parts.push(event.lead);
      const key = JSON.stringify(parts);
      return { event, leadMs: (event.lead ?? 10) * 60000, start, key, baseKey: key, startKey: JSON.stringify([event.id, event.date, event.start, 'started']) };
    })
    .filter((item) => item && Number.isFinite(item.start))
    .sort((a, b) => a.start - b.start);
}

export function reminderCandidates(events, now) {
  return eventCandidates(events, now).filter((item) => item.start >= now.getTime());
}

export function dueReminders(events, now, seen = {}) {
  return upcomingReminders(eventCandidates(events, now), now.getTime(), seen);
}

export function startedReminders(events, now, seen = {}) {
  return startingReminders(eventCandidates(events, now), now.getTime(), seen);
}

function upcomingReminders(candidates, timestamp, seen) {
  return candidates
    .filter(({ start, key, leadMs }) => start > timestamp && start - timestamp <= leadMs && !seen[key])
    .map((item) => ({ ...item, kind: 'upcoming' }));
}

function startingReminders(candidates, timestamp, seen, lastCheck = timestamp) {
  return candidates
    .filter(({ event, start, startKey }) => {
      if (seen[startKey] || timestamp < start) return false;
      if (timestamp - start <= START_GRACE_MS) return true;
      // Catch up only when this running scheduler crossed the start while asleep.
      if (lastCheck >= start || timestamp - start > 10 * 60000 || !event.end) return false;
      return timestamp < new Date(event.date + 'T' + event.end).getTime();
    })
    .map((item) => ({ ...item, key: item.startKey, kind: 'started' }));
}

export function evaluateReminders(events, now, seen, lastCheck) {
  const candidates = eventCandidates(events, now);
  const timestamp = now.getTime();
  return {
    due: [...upcomingReminders(candidates, timestamp, seen), ...startingReminders(candidates, timestamp, seen, lastCheck)],
    future: candidates.filter(({ start }) => start >= timestamp),
  };
}
