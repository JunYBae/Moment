import { evaluateReminders } from './reminders.mjs';

export function createReminderScheduler({ onDue, readSeen, writeSeen, now = () => new Date(), setTimer = setTimeout, clearTimer = clearTimeout }) {
  let events = [];
  let timer;
  let lastCheck;
  let seen;
  try { seen = readSeen() || {}; } catch { seen = {}; }
  if (typeof seen !== 'object' || Array.isArray(seen)) seen = {};

  function check() {
    clearTimer(timer);
    const current = now();
    const timestamp = current.getTime();
    for (const [key, start] of Object.entries(seen)) {
      if (typeof start !== 'number' || timestamp - start > 7 * 86400000) delete seen[key];
    }
    const { due, future } = evaluateReminders(events, current, seen, lastCheck);
    lastCheck = timestamp;
    if (due.length) {
      for (const reminder of due) seen[reminder.key] = reminder.start;
      try { writeSeen(seen); } catch { /* Continue with in-memory deduplication. */ }
      onDue(due);
    }
    let delay = 60000;
    for (const candidate of future) {
      if (!seen[candidate.key]) {
        const untilReminder = candidate.start - candidate.leadMs - timestamp;
        if (untilReminder > 0) delay = Math.min(delay, untilReminder);
      }
      if (!seen[candidate.startKey]) {
        const untilStart = candidate.start - timestamp;
        if (untilStart > 0) delay = Math.min(delay, untilStart);
      }
    }
    timer = setTimer(check, Math.max(100, delay));
  }
  return {
    check,
    sync(nextEvents, previousSeen) {
      events = Array.isArray(nextEvents) ? nextEvents : [];
      if (previousSeen && typeof previousSeen === 'object' && !Array.isArray(previousSeen)) {
        for (const [key, start] of Object.entries(previousSeen)) {
          if (typeof start === 'number' && Number.isFinite(start) && !seen[key]) seen[key] = start;
        }
      }
      check();
    },
    snapshot(){return {...seen}},
    reset(previous) {
      clearTimer(timer);
      events=[];
      lastCheck = undefined;
      seen=Object.fromEntries(Object.entries(previous||{}).filter(([,start])=>Number.isFinite(start)));
      try {writeSeen(seen)} catch { /* Keep in-memory history. */ }
    },
    stop() { clearTimer(timer); },
  };
}
