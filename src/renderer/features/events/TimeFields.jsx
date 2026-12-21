import { t } from '../../shared/i18n.mjs';
import { timePart, updateTimePart } from './timeFields.mjs';

export default function TimeFields({ label, value, onChange }) {
  return <fieldset className="time-fields">
    <legend>{label}</legend>
    <div className="time-fields-controls">
      <label><span className="sr-only">{t("{} 시",label)}</span><select aria-label={t("{} 시", label)} value={timePart(value, 'hour')} onChange={(event) => onChange(updateTimePart(value, 'hour', event.target.value))}>
        {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{t('{}시',String(hour).padStart(2,'0'))}</option>)}
      </select></label>
      <span className="time-fields-colon" aria-hidden="true">:</span>
      <label><span className="sr-only">{t("{} 분",label)}</span><select aria-label={t("{} 분", label)} value={timePart(value, 'minute')} onChange={(event) => onChange(updateTimePart(value, 'minute', event.target.value))}>
        {Array.from({ length: 60 }, (_, minute) => <option key={minute} value={minute}>{t('{}분',String(minute).padStart(2,'0'))}</option>)}
      </select></label>
    </div>
  </fieldset>;
}
