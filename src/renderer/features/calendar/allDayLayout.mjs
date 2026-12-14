// Each bar occupies one lane for its entire visible range.
export function layoutAllDay(events, dates) {
  if (!dates.length) return [];
  const visible = events
    .filter((event) => event.date && event.date <= dates[dates.length - 1] && (event.endDate || event.date) >= dates[0])
    .map((event) => ({
      event,
      start: Math.max(0, dates.findIndex((date) => date >= event.date)),
      end: dates.findLastIndex((date) => date <= (event.endDate || event.date)),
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
