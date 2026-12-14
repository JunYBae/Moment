import { allDayLength, dateNumber, occursOn, shiftDate } from './dateRange.mjs';
const DAY = 86400000;

export function matchesRecurrence(event, date) {
  const rule = event.recurrence;
  if (!event.date || !rule || date < event.date || (rule.until && date > rule.until)) return false;
  const delta = Math.round((dateNumber(date) - dateNumber(event.date)) / DAY);
  const interval = Math.max(1, Number(rule.interval) || 1);
  if (rule.unit === 'day') return delta % interval === 0;
  if (rule.unit === 'month' || rule.unit === 'year') {
    const [y,m,d] = date.split('-').map(Number);
    const [sy,sm,sd] = event.date.split('-').map(Number);
    const months = (y-sy)*12+m-sm;
    return months % (interval*(rule.unit === 'year' ? 12 : 1)) === 0 &&
      d === Math.min(sd, new Date(Date.UTC(y,m,0)).getUTCDate());
  }
  if (rule.unit !== 'week') return false;
  const startWeekday = new Date(dateNumber(event.date)).getUTCDay();
  const weekday = new Date(dateNumber(date)).getUTCDay();
  const weekIndex = Math.floor((delta + startWeekday) / 7);
  const weekdays = rule.weekdays?.length ? rule.weekdays : [startWeekday];
  return weekIndex % interval === 0 && weekdays.includes(weekday);
}

export function expandEvents(events, dates, includeException) {
  const wanted = new Set(dates);
  const orderedDates = [...wanted].sort();
  const result = [];
  for (const event of events) {
    if (!event.recurrence || !event.date) {
      if (!event.date || orderedDates.some((date) => occursOn(event, date))) result.push(event);
      continue;
    }
    const exceptions = event.exceptions || {};
    const candidates = new Set([...wanted, ...Object.keys(exceptions)]);
    const duration = allDayLength(event);
    if (duration && orderedDates.length) {
      for (const target of orderedDates.filter((d,i) => !i || shiftDate(orderedDates[i-1],1) !== d)) {
        for (let n=1;n<=duration;n++) candidates.add(shiftDate(target,-n));
      }
    }
    for (const occurrenceDate of candidates) {
      if (!matchesRecurrence(event, occurrenceDate)) continue;
      const override = exceptions[occurrenceDate];
      if (override?.deleted) continue;
      const occurrence = { ...event, date: occurrenceDate, ...(event.allDay ? { endDate: shiftDate(occurrenceDate, duration) } : {}), ...override, id: `${event.id}::${occurrenceDate}`, seriesId: event.id, occurrenceDate };
      if (occurrence.allDay && occurrence.date && !override?.endDate) occurrence.endDate = shiftDate(occurrence.date, duration);
      delete occurrence.exceptions;
      if (!occurrence.date || orderedDates.some((date) => occursOn(occurrence, date))
          || (override && includeException?.(override))) result.push(occurrence);
    }
  }
  return result;
}

export function updateOccurrence(events, occurrence, deleted = false) {
  return events.map((series) => {
    if (series.id !== occurrence.seriesId) return series;
    const previous = series.exceptions?.[occurrence.occurrenceDate] || {};
    const patch = deleted ? { deleted: true } : { ...previous };
    if (!deleted) {
      for (const key of ['title', 'date', 'endDate', 'start', 'end', 'allDay', 'color', 'done', 'note', 'link', 'priority', 'due', 'lead', 'pageId', 'blockId']) {
        const baseline = key === 'date' ? occurrence.occurrenceDate : key === 'endDate' && series.allDay ? shiftDate(occurrence.occurrenceDate, allDayLength(series)) : series[key];
        if (occurrence[key] === baseline || (occurrence[key] == null && baseline == null)) delete patch[key];
        else patch[key] = occurrence[key];
      }
      if (occurrence.date && !occurrence.allDay && (patch.start || patch.end || series.allDay)) {
        Object.assign(patch, {start:occurrence.start, end:occurrence.end, allDay:false});
      }
      if (occurrence.allDay && (patch.date || patch.endDate || !series.allDay)) {
        Object.assign(patch,{allDay:true,endDate:occurrence.endDate || occurrence.date,start:null,end:null});
      }
      delete patch.deleted;
    }
    const exceptions = { ...series.exceptions };
    if (Object.keys(patch).length) exceptions[occurrence.occurrenceDate] = patch;
    else delete exceptions[occurrence.occurrenceDate];
    return { ...series, exceptions };
  });
}
