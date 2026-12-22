import useClassification from '../categories/useClassification.js';
import { t } from '../../shared/i18n.mjs';
import { ask, notify } from '../../components/NoticeDialog.jsx';
import { useEffect, useMemo, useState } from 'react';
import { read, saveCollection } from '../../shared/storage.js';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';
import { validEvents } from '../settings/backup.mjs';
import { updateOccurrence } from './recurrence.mjs';
import useOutlook from './useOutlook.js';

export default function useEvents({ setDialog, categories, now }) {
  const outlook = useOutlook(now);
  const [undo, setUndo] = useState(null);
  const [saveError,setSaveError] = useState(false);
  const [local, setEvents] = useState(() => read(STORAGE_KEYS.events, []));
  const classification=useClassification(categories,local,setEvents,outlook);
  const events = useMemo(() => {
    if (!outlook.events.length) return local;
    const valid = new Set(categories.map(c => c.id));
    return local.concat(outlook.events.map(e => valid.has(e.color) ? e : { ...e, color:'violet' }));
  }, [local, outlook.events, categories]);

  useEffect(() => {
    try {
      saveCollection(STORAGE_KEYS.events, local);
      setSaveError(false);
    } catch { setSaveError(true); }
  }, [local]);
  useEffect(() => {
    window.moment?.syncReminderEvents(events, read(STORAGE_KEYS.reminders, {}));
  }, [events]);

  function prepareEvent(event,scope) {
    event=classification.prepare(event);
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
    return validEvents([{...event,id:event.id||'new'}]) ? event : null;
  }

  function applyEvent(current,event,scope,remove=false) {
    if (scope==='occurrence' && event.seriesId) return updateOccurrence(current,event,remove);
    if (remove) return current.filter(item=>item.id!==event.id);
    if (!event.id) return [...current,{...event,id:crypto.randomUUID()}];
    const updated = {...event};
    if (!updated.recurrence) delete updated.exceptions;
    return current.map(item=>item.id===event.id ? updated : item);
  }

  function saveEvent(event, scope) {
    if (event.outlook) {
      if (outlook.edit(classification.prepare(event))) setDialog(null);
      return;
    }
    const prepared = prepareEvent(event,scope);
    if (!prepared) return notify(t("날짜와 반복 회차 시간을 확인해 주세요."));
    setEvents(current=>applyEvent(current,prepared,scope));
    if(scope || event.id) setDialog(null);
  }

  function saveWidgetEvent(item,scope,remove,original) {
    // Do not overwrite changes made while the independent editor was open.
    if (original) {
      const current = events.find(event=>event.id===original.id);
      if (!current || JSON.stringify(current)!==JSON.stringify(original)) return false;
    } else if (item.id || remove || item.outlook) return false;
    if (item.outlook) return !remove && outlook.edit(classification.prepare(item));
    const event = remove ? item : prepareEvent(item,scope);
    if (!event) return false;
    if (!categories.some(category=>category.id===event.color)) event.color='violet';
    const next = applyEvent(local,event,scope,remove);
    try { saveCollection(STORAGE_KEYS.events,next); }
    catch { return false; }
    if (remove) setUndo({original,event});
    setEvents(next);
    return true;
  }

  async function deleteEvent(event, scope) {
    if (event.outlook) return;
    if (scope === 'series' && event.seriesId) {
      event = local.find(item => item.id === event.seriesId);
      if (!event) return;
    }
    if (scope === 'series' && event.recurrence && !await ask({
      title: t("반복 일정을 삭제할까요?"), subject: event.title, detail: t("이 일정의 모든 반복 회차가 삭제됩니다."),
      icon: 'trash', danger: true, accept: t("전체 삭제"),
    })) return;
    const original = events.find(item=>item.id===(event.seriesId||event.id));
    setUndo({original, event});
    setEvents(current=>applyEvent(current,event,scope,true));
    setDialog(null);
  }

  function toggleEvent(event) {
    const updated = { ...event, done: !event.done };
    if (event.outlook) return outlook.edit(updated);
    setEvents((current) => event.seriesId
      ? updateOccurrence(current, updated)
      : current.map((item) => item.id === event.id ? updated : item));
  }

  function restore() {
    const {event}=undo;
    const original=classification.clean(undo.original);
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
  return { classification, outlook, undo,restore,setUndo,saveError, events, setEvents, saveEvent, saveWidgetEvent, deleteEvent, toggleEvent };
}
