function covers(event,date) {
  const range = event.outlookWindow;
  return event.date && event.date <= date && date <= (event.endDate || event.date)
    && (!range || (range.from <= date && date <= range.through));
}

// Each bar occupies one lane for its entire visible range.
export function layoutAllDay(events, dates) {
  if (!dates.length) return [];
  const visible = events
    .filter(event => dates.some(date => covers(event,date)))
    .map((event) => ({
      event,
      start: dates.findIndex(date => covers(event,date)),
      end: dates.findLastIndex(date => covers(event,date)),
    }))
    .sort((a, b) => a.start - b.start || b.end - a.end || a.event.title.localeCompare(b.event.title));

  const laneEnds = [];
  return visible.map((item) => {
    let lane = laneEnds.findIndex((end) => end < item.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = item.end;
    return { ...item, lane };
  });
}

// Replace the original during resize so the preview never creates a duplicate lane.
export function allDayBars(events, drag) {
  const visible = events.filter(event => event.allDay);
  if (!drag?.active || !drag.preview?.allDay) return visible;
  if (drag.allDayEdge) {
    return visible.map(event => event.id === drag.event.id ? {...drag.preview,isPreview:true} : event);
  }
  return [...visible, {...drag.preview,id:'__preview__',isPreview:true}];
}
