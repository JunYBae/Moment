import { categoryVisibility } from '../events/categoryVisibility.mjs';
import { useMemo, useState } from 'react';
import { keyOf, mins, pad } from '../../shared/date.mjs';
import { occursOn } from '../events/dateRange.mjs';
import { expandEvents } from '../events/recurrence.mjs';
import { daysForView, moveAnchor } from './calendarViews.mjs';
import useCalendarDrag from './useCalendarDrag.js';

export default function useCalendarWorkspace({ categories, prepare, events, now, page, setEvents, setDialog }) {
  const [anchor, setAnchor] = useState(() => new Date());
  const [view, setView] = useState('주간');
  const [tab, setTab] = useState('오늘');
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const { drag, suppressClick, calendarScroll, startDrag, startSelection, resizeWithKeyboard } =
    useCalendarDrag({ prepare, setDialog, setEvents, setTab, view, page });
  const today = keyOf(now);
  const days = useMemo(() => daysForView(anchor, view), [anchor, view]);
  const occurrences = useMemo(() => expandEvents(events, [...days.map(keyOf), today]), [events, days, today]);
  const shown = useMemo(() => categoryVisibility(categories)(occurrences), [categories, occurrences]);
  const visibleEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? shown.filter((event) => [event.title,event.note].join(' ').toLowerCase().includes(query)) : shown;
  }, [shown, search]);
  const sidebarEvents = useMemo(() => visibleEvents
    .filter((event) => tab === 'TODO' ? !event.date : occursOn(event, today))
    .sort((left, right) => Number(Boolean(left.done))-Number(Boolean(right.done)) ||
      (tab==='TODO'? (['높음','보통','낮음'].indexOf(left.priority||'보통')-['높음','보통','낮음'].indexOf(right.priority||'보통') || (left.due||'z').localeCompare(right.due||'z')):0) ||
      `${left.start || ''}${left.title}`.localeCompare(`${right.start || ''}${right.title}`)),
  [visibleEvents, tab, today]);

  function openNew(date = keyOf(view==='작업주' && !days.some(d=>keyOf(d)===keyOf(anchor)) ? days[0] : anchor), start = '09:00') {
    const end = Math.min(mins(start) + 60, 1439);
    setDialog({ title: '', date, start, end: `${pad(Math.floor(end / 60))}:${pad(end % 60)}`, color: 'violet', done: false });
  }

  function openInboxTask() {
    setDialog({ title: '', date: null, start: null, end: null, color: 'violet', done: false });
  }

  function showToday() {
    setSearch(''); setShowSearch(false); setAnchor(new Date());
    setTab('오늘');
  }

  const shared = { now, today, drag, startDrag, suppressClick, openNew };

  return {
    showToday,
    showInbox: () => {setSearch('');setShowSearch(false);setTab('TODO')},
    sidebar: { ...shared, tab, setTab, search, setSearch, showSearch, setShowSearch, sidebarEvents, openInboxTask },
    panel: {
      ...shared, anchor, setAnchor, view, setView, days, visibleEvents, calendarScroll, startSelection, resizeWithKeyboard,
      navigate: (direction) => setAnchor((current) => moveAnchor(current, view, direction)),
    },
  };
}
