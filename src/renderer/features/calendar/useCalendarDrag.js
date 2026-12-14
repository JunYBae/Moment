import { useEffect, useRef, useState } from 'react';
import { moveTime, moveToAllDay, moveToInbox, resizeStartTime, resizeTime, selectionTime } from './dragTime.mjs';
import { updateOccurrence } from '../events/recurrence.mjs';
import { daysBetween, shiftDate } from '../events/dateRange.mjs';
import { mins, clamp } from '../../shared/date.mjs';

export default function useCalendarDrag({ setDialog, setEvents, setTab, view, page }) {
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const suppressClick = useRef(false);
  const calendarScroll = useRef(null);
  useEffect(() => { if (calendarScroll.current) calendarScroll.current.scrollTop = 7 * 76; }, [view, page]);
  useEffect(() => {
    let scrollFrame = 0;
    function updatePreview(pointer) {
      const current = dragRef.current;
      if (!current?.active) return;
      const hovered = document.elementFromPoint(pointer.clientX, pointer.clientY);
      const month = hovered?.closest('[data-month-date]');
      const target = hovered?.closest('.day-column');
      let allDayTarget = hovered?.closest('[data-all-day-drop]');
      const allDayRow = hovered?.closest('.all-day');
      if (!allDayTarget && allDayRow) {
        allDayTarget = Array.from(allDayRow.querySelectorAll('[data-all-day-drop]')).find((column) => {
          const rect = column.getBoundingClientRect();
          return pointer.clientX >= rect.left && pointer.clientX < rect.right;
        });
      }
      const overInbox = Boolean(hovered?.closest('[data-inbox-drop]')) && current.event?.date && (current.mode === 'move' || current.mode === 'sidebar');
      current.overInbox = Boolean(overInbox);
      current.allDayDropDate = allDayTarget?.dataset.allDayDrop || null;
      if (current.mode === 'resize-start' || current.mode === 'resize-end') {
        const column = calendarScroll.current?.querySelector(`.day-column[data-date="${current.event.date}"]`);
        if (!column) return;
        const pointerMinute = (pointer.clientY - column.getBoundingClientRect().top) / 76 * 60;
        const originalTime = current.mode === 'resize-start' ? current.event.start : current.event.end;
        const raw = mins(originalTime) + pointerMinute - current.pointerStartMinute;
        current.preview = current.mode === 'resize-start' ? resizeStartTime(current.event, raw) : resizeTime(current.event, raw);
      } else if (current.mode === 'create') {
        const column = calendarScroll.current?.querySelector(`.day-column[data-date="${current.date}"]`);
        if (!column) return;
        const raw = (pointer.clientY - column.getBoundingClientRect().top) / 76 * 60;
        current.preview = { ...selectionTime(current.date, current.startMinute, raw), title: '새 일정', color: 'violet' };
      } else if (overInbox) {
        current.preview = moveToInbox(current.event);
      } else if (month) {
        const date=shiftDate(month.dataset.monthDate,-(current.dayOffset||0));
        current.preview=current.event.allDay || !current.event.date ? moveToAllDay(current.event,date) : {...current.event,date};
      } else if (allDayTarget && calendarScroll.current?.contains(allDayTarget)) {
        current.preview = moveToAllDay(current.event, shiftDate(allDayTarget.dataset.allDayDrop, -(current.dayOffset || 0)));
      } else if (target && calendarScroll.current?.contains(target)) {
        const raw = (pointer.clientY - target.getBoundingClientRect().top) / 76 * 60 - current.offset;
        current.preview = moveTime(current.event, target.dataset.date, raw);
      } else {
        current.preview = null;
      }
      setDrag({ ...current });
    }
    function scrollWhileDragging() {
      const current = dragRef.current;
      const container = calendarScroll.current;
      if (!current?.active || !container || !current.lastPointer) { scrollFrame = 0; return; }
      const { clientX, clientY } = current.lastPointer;
      const bounds = container.getBoundingClientRect();
      if (clientX >= bounds.left && clientX <= bounds.right && clientY >= bounds.top && clientY <= bounds.bottom) {
        const upper = container.querySelector('.all-day')?.getBoundingClientRect().bottom || bounds.top + 68;
        const speed = clientY < upper + 36 ? -Math.min(16, (upper + 36 - clientY) / 3) : clientY > bounds.bottom - 36 ? Math.min(16, (clientY - bounds.bottom + 36) / 3) : 0;
        if (speed) { container.scrollTop += speed; updatePreview(current.lastPointer); }
      }
      scrollFrame = requestAnimationFrame(scrollWhileDragging);
    }
    function move(pointer) {
      const current = dragRef.current;
      if (!current || pointer.pointerId !== current.pointerId) return;
      if (!current.active && Math.hypot(pointer.clientX - current.x, pointer.clientY - current.y) < 5) return;
      current.active = true;
      current.lastPointer = { clientX: pointer.clientX, clientY: pointer.clientY };
      updatePreview(current.lastPointer);
      if (!scrollFrame) scrollFrame = requestAnimationFrame(scrollWhileDragging);
    }
    function finish(pointer) {
      const current = dragRef.current;
      if (!current) {
        if (suppressClick.current) setTimeout(() => { suppressClick.current = false; }, 0);
        return;
      }
      if (pointer.pointerId !== current.pointerId) return;
      if (current.active) {
        suppressClick.current = true;
        setTimeout(() => { suppressClick.current = false; }, 0);
        if (pointer.type !== 'pointercancel' && current.preview) {
          if (current.mode === 'create') setDialog({ ...current.preview, title: '', done: false });
          else {
            setEvents((items) => current.event.seriesId ? updateOccurrence(items, current.preview) : items.map((item) => item.id === current.event.id ? current.preview : item));
            if (current.overInbox) setTab('TODO');
          }
        }
      }
      dragRef.current = null;
      setDrag(null);
    }
    function cancel(event) {
      if (event.key === 'Escape' && dragRef.current) {
        if (dragRef.current.active) suppressClick.current = true;
        dragRef.current = null;
        setDrag(null);
      }
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('keydown', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('keydown', cancel);
      cancelAnimationFrame(scrollFrame);
    };
  }, []);
  function startDrag(pointer, event, mode, displayDate) {
    if (pointer.button !== 0) return;
    if (mode.startsWith('resize-')) { pointer.preventDefault(); pointer.stopPropagation(); }
    const column = pointer.currentTarget.closest('.day-column');
    const offset = mode === 'move' && column && !event.allDay ? clamp((pointer.clientY - column.getBoundingClientRect().top) / 76 * 60 - mins(event.start), 0, mins(event.end) - mins(event.start)) : 0;
    const pointerStartMinute = column ? (pointer.clientY - column.getBoundingClientRect().top) / 76 * 60 : 0;
    const dayOffset = event.allDay && event.date && displayDate ? daysBetween(event.date, displayDate) : 0;
    dragRef.current = { event, mode, offset, dayOffset, pointerStartMinute, pointerId: pointer.pointerId, x: pointer.clientX, y: pointer.clientY, active: false, preview: null };
  }
  function startSelection(pointer, date) {
    if (pointer.button !== 0) return;
    pointer.preventDefault();
    const column = pointer.currentTarget.closest('.day-column');
    const startMinute = clamp((pointer.clientY - column.getBoundingClientRect().top) / 76 * 60, 0, 1439);
    dragRef.current = { mode: 'create', date, startMinute, pointerId: pointer.pointerId, x: pointer.clientX, y: pointer.clientY, active: false, preview: null };
  }
  function resizeWithKeyboard(keyEvent, event, edge) {
    if (keyEvent.key !== 'ArrowUp' && keyEvent.key !== 'ArrowDown') return;
    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    const raw = mins(edge === 'start' ? event.start : event.end) + (keyEvent.key === 'ArrowUp' ? -15 : 15);
    const updated = edge === 'start' ? resizeStartTime(event, raw) : resizeTime(event, raw);
    setEvents((items) => event.seriesId ? updateOccurrence(items, updated) : items.map((item) => item.id === event.id ? updated : item));
  }
  return { drag, suppressClick, calendarScroll, startDrag, startSelection, resizeWithKeyboard };
}
