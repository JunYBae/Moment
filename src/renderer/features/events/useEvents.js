import { useEffect, useState } from 'react';
import { read } from '../../shared/storage.js';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';
import { validEvents } from '../settings/backup.mjs';
import { updateOccurrence } from './recurrence.mjs';

export default function useEvents({ setDialog }) {
  const [undo, setUndo] = useState(null);
  const [saveError,setSaveError] = useState(false);
  const [events, setEvents] = useState(() => read(STORAGE_KEYS.events, []));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(events));
      setSaveError(false);
    } catch { setSaveError(true); }
    window.moment?.syncReminderEvents(events, read(STORAGE_KEYS.reminders, {}));
  }, [events]);

  function saveEvent(event, scope) {
    if (scope === 'series' && event.recurrence && event.exceptions) {
      const old = events.find(item=>item.id===event.id);
      const exceptions = {...event.exceptions};
      for (const [date,p] of Object.entries(exceptions)) {
        if (p.deleted || p.date === null) continue;
        if (p.start || p.end) exceptions[date]={...p,allDay:false,start:p.start||old.start,end:p.end||old.end};
        else if (p.date && !p.endDate && event.allDay) exceptions[date]={...p,endDate:p.date};
      }
      event={...event,exceptions};
    }
    if (!validEvents([{...event,id:event.id||'new'}])) return window.alert('날짜와 반복 회차 시간을 확인해 주세요.');
    setEvents((current) => {
      if (scope === 'occurrence' && event.seriesId) return updateOccurrence(current, event);
      if (event.id) {
        const updated = { ...event };
        if (!updated.recurrence) delete updated.exceptions;
        return current.map((item) => item.id === event.id ? updated : item);
      }
      return [...current, { ...event, id: crypto.randomUUID() }];
    });
    if(scope || event.id) setDialog(null);
  }

  function deleteEvent(event, scope) {
    if (scope === 'series' && event.recurrence && !window.confirm('모든 반복 회차를 삭제할까요?')) return;
    const original = events.find(item=>item.id===(event.seriesId||event.id));
    setUndo({original, event});
    setEvents((current) => scope === 'occurrence' && event.seriesId
      ? updateOccurrence(current, event, true)
      : current.filter((item) => item.id !== event.id));
    setDialog(null);
  }

  function toggleEvent(event) {
    const updated = { ...event, done: !event.done };
    setEvents((current) => event.seriesId
      ? updateOccurrence(current, updated)
      : current.map((item) => item.id === event.id ? updated : item));
  }

  function restore() {
    const {original,event}=undo;
    setEvents(items=>event.seriesId ? items.map(item=>{
      if(item.id!==original.id) return item;
      const exceptions={...item.exceptions};
      const old=original.exceptions?.[event.occurrenceDate];
      if(old) exceptions[event.occurrenceDate]=old;
      else delete exceptions[event.occurrenceDate];
      return {...item,exceptions};
    }) : [...items,original]);
    setUndo(null);
  }
  return { undo,restore,setUndo,saveError, events, setEvents, saveEvent, deleteEvent, toggleEvent };
}
