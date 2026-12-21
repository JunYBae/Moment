import { t } from '../../shared/i18n.mjs';
import PriorityFlag from '../../components/PriorityFlag.jsx';
import { WEEK, keyOf } from '../../shared/date.mjs';
import {holiday} from './holidays.mjs';
import CalendarCheck from './CalendarCheck.jsx';
import { occursOn } from '../events/dateRange.mjs';
import AllDayBar from './AllDayBar.jsx';
import { allDayBars, layoutAllDay } from './allDayLayout.mjs';

export default function MonthCalendar(props) {
  const { anchor, days, today, drag, setAnchor, setView, openNew, visibleEvents, isDimmed, colorFor, startDrag, suppressClick, setDialog, toggleEvent } = props;
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, index) => days.slice(index * 7, index * 7 + 7));
  const eventsByDay = allDayBars(visibleEvents, drag);
  const dates = weeks.map(week => week.map(keyOf));
  const weekBars = dates.map(week => layoutAllDay(eventsByDay, week));
  function dragAllDay(pointer, event) {
    const cells = pointer.currentTarget.closest('.month-grid')?.querySelectorAll('[data-month-date]') || [];
    const hovered = Array.from(cells).find((cell) => {
      const rect = cell.getBoundingClientRect();
      return pointer.clientX >= rect.left && pointer.clientX < rect.right && pointer.clientY >= rect.top && pointer.clientY < rect.bottom;
    });
    startDrag(pointer, event, 'move', hovered?.dataset.monthDate);
  }
  return <div className="month-calendar">
    <div className="month-weekdays">{WEEK.map((day) => <div key={day}>{t(day)}</div>)}</div>
    <div className="month-grid">{days.map((day, index) => {
      const key = keyOf(day);
      const events = visibleEvents.filter((event) => !event.allDay && occursOn(event, key)).sort((a, b) => a.start.localeCompare(b.start));
      const lanes = weekBars[Math.floor(index / 7)].reduce((max, bar) => Math.max(max, bar.lane + 1), 0);
      return <div data-month-date={key} aria-current={key === today ? "date" : undefined} data-drop={drag?.preview?.date===key} data-holiday={holiday(key)} className={`month-cell ${day.getMonth() !== anchor.getMonth() ? 'outside' : ''}`} style={{ gridColumn: index % 7 + 1, gridRow: Math.floor(index / 7) + 1 }} key={key} onDoubleClick={() => openNew(key)}>
        <button className={`month-date ${key === today ? 'is-today' : ''}`} onClick={() => { setAnchor(day); setView('1일'); }}>{t("{}일",day.getDate())}</button><small className="holiday">{holiday(key)}</small>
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
      {bars.map(bar => <AllDayBar key={bar.event.id} bar={bar} dates={dates[week]}
        onMove={dragAllDay} controls={props} />)}
    </div>)}</div>
  </div>;
}
