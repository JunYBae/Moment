import { t } from '../../shared/i18n.mjs';
import PriorityFlag from '../../components/PriorityFlag.jsx';
import CalendarCheck from './CalendarCheck.jsx';

export default function AllDayBar({ bar, dates, onMove, controls }) {
  const { event, start, end, lane } = bar;
  const { drag, colorFor, isDimmed, startDrag, suppressClick, setDialog, toggleEvent, resizeWithKeyboard } = controls;
  const style = { gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 1, '--event-color': colorFor(event.color) };
  if (event.isPreview) return <div className="all-day-preview" style={style}>{event.title}</div>;

  function handle(edge) {
    const label = edge === 'start' ? t("시작일") : t("종료일");
    return <button type="button" className="all-day-resize" data-edge={edge}
      aria-label={event.title + ' ' + label + (" " + t("조절"))} aria-keyshortcuts="ArrowLeft ArrowRight"
      title={label + (" " + t("조절 · 드래그 또는 ← →"))}
      onPointerDown={pointer => startDrag(pointer, event, 'resize-' + edge)}
      onClick={click => click.stopPropagation()}
      onKeyDown={key => resizeWithKeyboard(key, event, edge)} />;
  }
  const editable = !event.outlook && dates.length > 1;
  return <div role="button" tabIndex={0} style={style}
    className={`all-day-event ${event.done ? 'done' : ''} ${isDimmed(event) ? 'category-dimmed' : ''} ${drag?.active && drag.event?.id === event.id ? 'dragging' : ''}`}
    onPointerDown={pointer => onMove(pointer,event)}
    onClick={() => { if (!suppressClick.current) setDialog(event); }}
    onDoubleClick={click => click.stopPropagation()}
    onKeyDown={key => {
      if (key.target === key.currentTarget && (key.key === 'Enter' || key.key === ' ')) {
        key.preventDefault();
        setDialog(event);
      }
    }}>
    {editable && dates[start] === event.date && handle('start')}
    <CalendarCheck event={event} onToggle={toggleEvent} />
    <span><PriorityFlag priority={event.priority} />{event.title}</span>
    {editable && dates[end] === (event.endDate || event.date) && handle('end')}
  </div>;
}
