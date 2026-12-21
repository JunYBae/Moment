import { t } from '../../shared/i18n.mjs';
import Icon from '../../components/Icon.jsx';

export default function CalendarCheck({ event, onToggle }) {
  return <button type="button" className="calendar-check" aria-label={`${event.title} ${event.done ? t("완료 취소") : t("완료")}`} aria-pressed={Boolean(event.done)} onPointerDown={(pointer) => pointer.stopPropagation()} onClick={(click) => { click.stopPropagation(); onToggle(event); }} onDoubleClick={(click) => click.stopPropagation()} onKeyDown={(key) => key.stopPropagation()}>{event.done && <Icon name="check" size={12} />}</button>;
}
