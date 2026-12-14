import { timePart, updateTimePart } from './timeFields.mjs';

export default function TimeFields({ label, value, onChange }) {
  return <fieldset className="time-fields">
    <legend>{label}</legend>
    <div className="time-fields-controls">
      <label><span className="sr-only">{label} 시</span><select aria-label={`${label} 시`} value={timePart(value, 'hour')} onChange={(event) => onChange(updateTimePart(value, 'hour', event.target.value))}>
        {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{String(hour).padStart(2, '0')}시</option>)}
      </select></label>
      <span className="time-fields-colon" aria-hidden="true">:</span>
      <label><span className="sr-only">{label} 분</span><select aria-label={`${label} 분`} value={timePart(value, 'minute')} onChange={(event) => onChange(updateTimePart(value, 'minute', event.target.value))}>
        {Array.from({ length: 60 }, (_, minute) => <option key={minute} value={minute}>{String(minute).padStart(2, '0')}분</option>)}
      </select></label>
    </div>
  </fieldset>;
}
