import { expandEvents } from '../events/recurrence.mjs';

// Lazy note bodies have enumerable getters. Never spread a page into the worker.
export function finderSource(events, pages) {
  return { events, pages: pages.map(({title, values}) => ({title, values})) };
}

export function buildIndex({events, pages}) {
  const rows = [];
  function addEvent(item, ref) {
    const text = [item.title, item.note, item.link, item.date, item.due].join(' ').toLowerCase();
    rows.push({text, ref});
  }
  events.forEach((event, index) => {
    addEvent(event, index);
    if (!event.recurrence || !event.exceptions) return;
    for (const item of expandEvents([event], Object.keys(event.exceptions))) {
      const patch = event.exceptions[item.occurrenceDate];
      if (patch && !patch.deleted && (item.title !== event.title || item.note !== event.note || item.date === null)) {
        addEvent(item, item);
      }
    }
  });
  pages.forEach((page, index) => {
    const text = [page.title, ...Object.values(page.values ?? {})].join(' ').toLowerCase();
    rows.push({text, ref:events.length + index});
  });
  return rows;
}

// Return source offsets except for changed occurrences, which have no source row.
export function searchIndex(rows, query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const matches = [];
  for (const {text, ref} of rows) {
    if (terms.every(term => text.includes(term))) matches.push(ref);
  }
  return matches;
}
