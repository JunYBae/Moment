import PriorityFlag from '../../components/PriorityFlag.jsx';
import { WEEK, keyOf } from '../../shared/date.mjs';
import {holiday} from './holidays.mjs';
import CalendarCheck from './CalendarCheck.jsx';
import { occursOn } from '../events/dateRange.mjs';
import { layoutAllDay } from './allDayLayout.mjs';

export default function MonthCalendar({ anchor, days, today, drag, setAnchor, setView, openNew, visibleEvents, isDimmed, colorFor, startDrag, suppressClick, setDialog, toggleEvent }) {
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, index) => days.slice(index * 7, index * 7 + 7));
  const weekBars = weeks.map((week) => layoutAllDay(visibleEvents.filter((event) => event.allDay), week.map(keyOf)));
  function dragAllDay(pointer, event) {
    const cells = pointer.currentTarget.closest('.month-grid')?.querySelectorAll('[data-month-date]') || [];
    const hovered = Array.from(cells).find((cell) => {
      const rect = cell.getBoundingClientRect();
      return pointer.clientX >= rect.left && pointer.clientX < rect.right && pointer.clientY >= rect.top && pointer.clientY < rect.bottom;
    });
    startDrag(pointer, event, 'move', hovered?.dataset.monthDate);
  }
  return <div className="month-calendar">
    <div className="month-weekdays">{WEEK.map((day) => <div key={day}>{day}</div>)}</div>
    <div className="month-grid">{days.map((day, index) => {
      const key = keyOf(day);
      const events = visibleEvents.filter((event) => !event.allDay && occursOn(event, key)).sort((a, b) => a.start.localeCompare(b.start));
      const lanes = weekBars[Math.floor(index / 7)].reduce((max, bar) => Math.max(max, bar.lane + 1), 0);
      return <div data-month-date={key} aria-current={key === today ? "date" : undefined} data-drop={drag?.preview?.date===key} data-holiday={holiday(key)} className={`month-cell ${day.getMonth() !== anchor.getMonth() ? 'outside' : ''}`} style={{ gridColumn: index % 7 + 1, gridRow: Math.floor(index / 7) + 1 }} key={key} onDoubleClick={() => openNew(key)}>
        <button className={`month-date ${key === today ? 'is-today' : ''}`} onClick={() => { setAnchor(day); setView('1일'); }}>{day.getDate()}일</button><small className="holiday">{holiday(key)}</small>
        <div className="month-events" style={{ paddingTop: lanes * 24 }}>{events.map((event) => <div
          key={event.id}
          role="button"
          tabIndex={0}
          className={`month-event ${isDimmed(event) ? 'category-dimmed' : ''} ${event.done ? 'done' : ''}`}
          style={{ '--event-color': colorFor(event.color) }}
          onPointerDown={(pointer) => startDrag(pointer, event, 'move', key)}
          onClick={() => { if (!suppressClick.current) setDialog(event); }}
          onDoubleClick={(click) => click.stopPropagation()}
          onKeyDown={(keyEvent) => {
            if (keyEvent.target === keyEvent.currentTarget && (keyEvent.key === 'Enter' || keyEvent.key === ' ')) {
              keyEvent.preventDefault();
              setDialog(event);
            }
          }}
        >
          <CalendarCheck event={event} onToggle={toggleEvent} />
          <span className="month-event-title"><PriorityFlag priority={event.priority} />{event.start} {event.title}</span>
        </div>)}</div>
      </div>;
    })}
    {weekBars.map((bars, week) => <div className="month-all-day-bars" key={week} style={{ gridColumn: '1 / -1', gridRow: week + 1 }}>
      {bars.map(({ event, start, end, lane }) => <div
        key={event.id}
        role="button"
        tabIndex={0}
        className={`all-day-event ${event.done ? 'done' : ''} ${isDimmed(event) ? 'category-dimmed' : ''}`}
        style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 1, '--event-color': colorFor(event.color) }}
        onPointerDown={(pointer) => dragAllDay(pointer, event)}
        onClick={() => { if (!suppressClick.current) setDialog(event); }}
        onDoubleClick={(click) => click.stopPropagation()}
        onKeyDown={(keyEvent) => {
          if (keyEvent.target === keyEvent.currentTarget && (keyEvent.key === 'Enter' || keyEvent.key === ' ')) {
            keyEvent.preventDefault();
            setDialog(event);
          }
        }}
      ><CalendarCheck event={event} onToggle={toggleEvent} /><span><PriorityFlag priority={event.priority} />{event.title}</span></div>)}
    </div>)}</div>
  </div>;
}
