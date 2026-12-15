import PriorityFlag from '../../components/PriorityFlag.jsx';
import { WEEK, keyOf, pad, mins, displayTime } from '../../shared/date.mjs';
import { layoutEvents } from './dragTime.mjs';
import {holiday} from './holidays.mjs';
import CalendarCheck from './CalendarCheck.jsx';
import { layoutAllDay } from './allDayLayout.mjs';

function AllDayGrid({ days, visibleEvents, drag, isDimmed, colorFor, startDrag, suppressClick, setDialog, toggleEvent }) {
  const dates = days.map(keyOf);
  const events = visibleEvents.filter((event) => event.allDay);
  if (drag?.active && drag.preview?.allDay) {
    events.push({ ...drag.preview, id: '__preview__', isPreview: true });
  }
  const bars = layoutAllDay(events, dates);
  function handleDrag(pointer, event) {
    const row = pointer.currentTarget.closest('.all-day');
    const columns = row?.querySelectorAll('[data-all-day-drop]') || [];
    const hovered = Array.from(columns).find((column) => {
      const rect = column.getBoundingClientRect();
      return pointer.clientX >= rect.left && pointer.clientX < rect.right;
    });
    startDrag(pointer, event, 'move', hovered?.dataset.allDayDrop);
  }
  return <div className="all-day">
    <div>종일</div>
    {dates.map((date, index) => <div key={date} data-all-day-drop={date} style={{ gridColumn: index + 2, gridRow: 1 }} className={`all-day-column ${drag?.active && drag.allDayDropDate === date && drag.preview?.allDay ? 'drop-target' : ''}`} />)}
    <div className="all-day-bars">
      {bars.map(({ event, start, end, lane }) => event.isPreview
        ? <div key="__preview__" className="all-day-preview" style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 1, '--event-color': colorFor(event.color) }}>{event.title}</div>
        : <div
          key={event.id}
          role="button"
          tabIndex={0}
          className={`all-day-event ${event.done ? 'done' : ''} ${isDimmed(event) ? 'category-dimmed' : ''} ${drag?.active && drag.event?.id === event.id ? 'dragging' : ''}`}
          style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 1, '--event-color': colorFor(event.color) }}
          onPointerDown={(pointer) => handleDrag(pointer, event)}
          onClick={() => { if (!suppressClick.current) setDialog(event); }}
          onKeyDown={(keyEvent) => {
            if (keyEvent.target === keyEvent.currentTarget && (keyEvent.key === 'Enter' || keyEvent.key === ' ')) {
              keyEvent.preventDefault();
              setDialog(event);
            }
          }}
        ><CalendarCheck event={event} onToggle={toggleEvent} /><span><PriorityFlag priority={event.priority} />{event.title}</span></div>)}
    </div>
  </div>;
}

function CalendarEvent({ event, column, columns, isDimmed, colorFor, drag, startDrag, suppressClick, setDialog, toggleEvent, resizeWithKeyboard }) {
  const top = Math.max(0, mins(event.start) / 60 * 76);
  const bottom = Math.min(1824, mins(event.end) / 60 * 76);
  if (bottom <= 0 || top >= 1824) return null;
  return <div
    role="button"
    tabIndex={0}
    className={`calendar-event draggable ${isDimmed(event) ? 'category-dimmed' : ''} ${event.done ? 'done' : ''} ${drag?.active && drag.event?.id === event.id ? 'dragging' : ''}`}
    style={{ top, height: Math.max(30, bottom - top), left: `calc(${column * 100 / columns}% + 4px)`, width: `calc(${100 / columns}% - 8px)`, '--event-color': colorFor(event.color) }}
    onPointerDown={(pointer) => startDrag(pointer, event, 'move')}
    onClick={() => { if (!suppressClick.current) setDialog(event); }}
    onKeyDown={(keyEvent) => {
      if (keyEvent.target === keyEvent.currentTarget && (keyEvent.key === 'Enter' || keyEvent.key === ' ')) {
        keyEvent.preventDefault();
        setDialog(event);
      }
    }}
  >
    <div className="calendar-event-header"><CalendarCheck event={event} onToggle={toggleEvent} /><strong><PriorityFlag priority={event.priority} />{event.title}</strong></div>
    <span>{displayTime(event.start)} – {displayTime(event.end)}</span>
    {['start', 'end'].map((edge) => <button
      key={edge}
      type="button"
      className={`resize-handle resize-${edge}`}
      aria-label={`${event.title} ${edge === 'start' ? '시작' : '종료'} 시간 조정`}
      onPointerDown={(pointer) => startDrag(pointer, event, `resize-${edge}`)}
      onKeyDown={(keyEvent) => resizeWithKeyboard(keyEvent, event, edge)}
      onClick={(click) => click.stopPropagation()}
    />)}
  </div>;
}

export default function TimeGrid(props) {
  const { calendarScroll, days, now, today, visibleEvents, drag, isDimmed, colorFor, openNew, startSelection } = props;
  return <div className="calendar-scroll" ref={calendarScroll}>
    <div className="calendar-grid" style={{ '--columns': days.length }}>
      <div className="grid-header">
        <div className="timezone">GMT{now.getTimezoneOffset() <= 0 ? '+' : '-'}{Math.abs(now.getTimezoneOffset() / 60)}</div>
        {days.map((day) => {
          const isToday = keyOf(day) === today;
          return <div aria-current={isToday ? "date" : undefined} className={`day-heading ${isToday ? 'current' : ''}`} key={keyOf(day)}><span className={holiday(keyOf(day))?"holiday":""} title={holiday(keyOf(day))}>{holiday(keyOf(day))||WEEK[day.getDay()]}</span><strong>{day.getDate()}일</strong></div>;
        })}
      </div>
      <AllDayGrid {...props} />
      <div className="time-body">
        <div className="time-labels">{Array.from({ length: 24 }, (_, hour) => <div key={hour}>{hour < 12 ? '오전' : '오후'} {(hour % 12) || 12}시</div>)}</div>
        {days.map((day) => {
          const key = keyOf(day);
          const events = visibleEvents.filter((event) => event.date === key && !event.allDay);
          const layout = layoutEvents(events);
          return <div className={`day-column ${key === today ? 'today-column' : ''} ${drag?.active && drag.preview?.date === key && !drag.preview.allDay ? 'drop-target' : ''}`} data-date={key} key={key}>
            {Array.from({ length: 24 }, (_, hour) => <div className="hour-cell" key={hour} onPointerDown={(pointer) => startSelection(pointer, key)} onDoubleClick={() => openNew(key, `${pad(hour)}:00`)} />)}
            {events.map((event) => <CalendarEvent key={event.id} {...props} event={event} {...layout.get(event.id)} />)}
            {drag?.active && drag.preview?.date === key && !drag.preview.allDay && <div className={`drag-preview ${isDimmed(drag.preview) ? 'category-dimmed' : ''}`} style={{ top: mins(drag.preview.start) / 60 * 76, height: Math.max(30, (mins(drag.preview.end) - mins(drag.preview.start)) / 60 * 76), '--event-color': colorFor(drag.preview.color) }}><strong>{drag.preview.title}</strong><div>{displayTime(drag.preview.start)} - {displayTime(drag.preview.end)}</div></div>}
            {key === today && <div className="now-line" style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * 76 }}><i /></div>}
          </div>;
        })}
      </div>
    </div>
  </div>;
}
