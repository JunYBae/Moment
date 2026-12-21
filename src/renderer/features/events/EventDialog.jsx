import { t } from '../../shared/i18n.mjs';
import { ask } from '../../components/NoticeDialog.jsx';
import { useEffect, useState } from 'react';
import { safeWebUrl } from '../notion/notionContent.mjs';
import Icon from '../../components/Icon.jsx';
import CategoryPicker from '../categories/CategoryPicker.jsx';
import TimeFields from './TimeFields.jsx';
import { WEEK, keyOf, mins } from '../../shared/date.mjs';

function reminderSummary(form, sound) {
  if (!form.date) return t("일정 날짜와 시작 시간을 정하면 알림을 받을 수 있습니다.");
  if (form.outlook && form.allDay) return t("종일 일정은 알림이 없습니다.");
  if (form.allDay) return t("종일 일정은 알림이 없습니다. 종일을 끄고 시간을 지정하세요.");
  if (form.done) return t("완료된 일정에는 알림이 울리지 않습니다.");
  if (form.lead === -1) return t("이 일정의 알림이 꺼져 있습니다.");
  if (!form.start) return t("시작 시간을 선택하세요.");
  const start = new Date(form.date + 'T' + form.start);
  const before = new Date(start.getTime() - (form.lead ?? 10) * 60000);
  const at = before.toTimeString().slice(0,5);
  const lead = before < start ? (keyOf(before) !== form.date ? (t("전날") + " ") : '') + at + (" " + t("사전 ·") + " ") : '';
  if (!form.recurrence && start.getTime() + 60000 < Date.now()) return t("시작 시각이 지나 예정된 알림이 없습니다.");
  return (sound ? t("소리와 팝업") : t("팝업만")) + '  ·  ' + lead + form.start + (" " + t("시작"));
}

export default function EventDialog({ autoEnabled, sound, initial, defaultDate, pages, openPage, series, categories, managingCategories, onManageCategories, onClose, onSave, onDelete }) {
  const [form, setForm] = useState(initial);
  const [scope, setScope] = useState(initial.seriesId ? 'occurrence' : 'series');
  const [drafts,setDrafts]=useState({});
  function changeScope(next){
    if(next===scope)return;
    setDrafts({...drafts,[scope]:form});
    setScope(next);
    setForm(drafts[next]||(next==='series'?series:initial));
  }
  const [error, setError] = useState('');
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    function closeOnEscape(event) { if (event.key === 'Escape' && !managingCategories) close(); }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose, managingCategories, form, scope]);
  useEffect(() => {
    if (form.color && !categories.some((category) => category.id === form.color)) update('color', 'violet');
  }, [categories, form.color]);
  async function close() {
    if (JSON.stringify(form) === JSON.stringify(scope === 'series' && series ? series : initial) || await ask({ title: t("저장하지 않고 닫을까요?"), detail: t("수정한 내용이 사라집니다."), danger: true, accept: t("저장 안 하고 닫기") })) onClose();
  }
  function submit(event) {
    event.preventDefault();
    if (form.outlook) return onSave(form);
    if (!form.title.trim()) return setError(t("할 일 이름을 입력해 주세요."));
    if (form.date && !form.allDay && (!form.start || !form.end || mins(form.end) <= mins(form.start))) return setError(t("종료 시간은 시작 시간보다 늦어야 합니다."));
    if (form.date && form.allDay && form.endDate && form.endDate < form.date) return setError(t("종료일은 시작일과 같거나 이후여야 합니다."));
    if (scope === 'series' && form.recurrence?.until && form.date && form.recurrence.until < form.date) return setError(t("반복 종료일은 시작일 이후여야 합니다."));
    if (scope === 'series' && form.recurrence?.unit === 'week' && form.recurrence.weekdays && !form.recurrence.weekdays.length) return setError(t("반복할 요일을 하나 이상 선택해 주세요."));
    onSave({ ...form, title: form.title.trim(), endDate: form.allDay ? form.endDate || form.date : null, recurrence: form.date ? form.recurrence : null }, scope);
  }
  function toggleSchedule() {
    setForm((current) => current.date
      ? { ...current, date: null, endDate: null, start: null, end: null, allDay: false }
      : { ...current, date: defaultDate ?? keyOf(new Date()), endDate: null, start: '09:00', end: '10:00', allDay: false });
  }
  return <div className="dialog-backdrop" onMouseDown={close}><section className="dialog task-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onMouseDown={(event) => event.stopPropagation()}>
    <form onSubmit={submit}>
      <div className="task-dialog-header"><CategoryPicker categories={categories} value={form.color || 'violet'} autoEnabled={autoEnabled} pendingAuto={form.resetCategory} auto={form.resetCategory || form.categorySource==='auto'}
        onChange={color=>setForm(current=>({...current,color:color??'violet',categorySource:color?'manual':'default',categoryRuleId:null,resetCategory:!color}))} /><button type="button" className="category-manage-link" onClick={onManageCategories}>{t("카테고리 관리")}</button><span className="task-header-spacer" /><button type="button" className="icon-button" aria-label={t("닫기")} onClick={close}><Icon name="close" /></button></div>
      <h2 id="dialog-title" className="sr-only">{form.id ? t("할 일 수정") : t("새 할 일")}</h2>
      <div className="task-editor-body"><div className="task-title-row"><button type="button" disabled={!!(form.outlook && form.recurrence && !form.seriesId)} className={`editor-checkbox ${form.done ? 'checked' : ''}`} aria-label={form.done ? t("완료 취소") : t("완료 표시")} aria-pressed={Boolean(form.done)} onClick={() => update('done', !form.done)}>{form.done && <Icon name="check" size={15} />}</button><input readOnly={!!form.outlook} autoFocus aria-label={t("할 일 이름")} className="task-title-input" value={form.title} onChange={(event) => update('title', event.target.value)} placeholder={t("새 할 일")} /></div>
      <textarea aria-label={t("메모")} className="task-note-input" value={form.note || ''} onChange={(event) => update('note', event.target.value)} placeholder={t("메모 추가")} />
      <label className="task-link-row"><span>↗</span><input type="url" value={form.link || ''} onChange={(event) => update('link', event.target.value)} placeholder={t("링크 추가 (https://...)")} aria-label={t("링크")} /></label>
      {safeWebUrl(form.link) && <a className="moment-chip" href={safeWebUrl(form.link)} target="_blank" rel="noreferrer">{t("링크 열기 ↗")}</a>}
      <div className="details-grid">
        <label>{t("우선순위")}<select value={form.priority||'보통'} onChange={e=>update('priority',e.target.value)}>{['높음','보통','낮음'].map(p=><option key={p} value={p}>{t(p)}</option>)}</select></label>
        <label>{t("마감일")}<input type="date" value={form.due||''} onChange={e=>update('due',e.target.value)}/></label>
        <label>{t("알림")}<select aria-describedby="alarm-summary" disabled={!form.date||form.allDay} value={form.lead??10} onChange={e=>update('lead',Number(e.target.value))}>{[-1,0,5,10,15,30,60,120,1440].map(n=><option key={n} value={n}>{n<0?t("끄기"):!n?t("시작 시만"):n===1440?t("하루 전 + 시작 시"):n>=60?t("{}시간 전 + 시작 시",n/60):t("{}분 전 + 시작 시",n)}</option>)}</select></label>
        <label>{t("연결 문서")}<select value={form.pageId||''} onChange={e=>setForm({...form,pageId:e.target.value,blockId:null})}><option value="">{t("연결 안 함")}</option>{pages.map(p=><option key={p.id} value={p.id}>{p.title||t("제목 없음")}</option>)}</select></label>
      </div>
      <div id="alarm-summary" aria-live="polite">{reminderSummary(form,sound)}</div>
      {pages.some(p=>p.id===form.pageId)&&<button className="moment-chip" type="button" onClick={async()=>{if(JSON.stringify(form)===JSON.stringify(initial)||await ask({ title: t("연결 문서를 열까요?"), detail: t("저장하지 않은 수정 내용이 사라집니다."), danger: true, accept: t("문서 열기") })) openPage(form.pageId)}}>{t("연결 문서 열기 ↗")}</button>}
      {form.outlook ? <div className="schedule-section outlook-schedule">
        <strong>{t("Outlook Classic · 읽기 전용")}</strong>
        <p>{form.date}{form.allDay ? (" " + t("종일")) : ' '+form.start} {form.endDate && form.endDate!==form.date ? ' – '+form.endDate : ''}{!form.allDay && (form.endDate ? ' ' : ' – ')+form.end}</p>
        {form.location && <p>{form.location}</p>}
        {form.recurrence && <p>{t("반복 일정의 카테고리와 메모 등 설정은 모든 회차에 적용됩니다. 완료 여부는 각 회차에서 변경하세요.")}</p>}
      </div> : <div className="schedule-section"><div className="schedule-heading"><div><Icon name="calendar" size={17} /><strong>{t("일정")}</strong><span>{form.date ? t("시간을 정했어요") : t("아직 정해지지 않았어요")}</span></div><button type="button" className="schedule-toggle" aria-pressed={Boolean(form.date)} onClick={toggleSchedule}>{form.date ? t("일정 제거") : t("+ 일정 추가")}</button></div>
      {form.date && <><div className="all-day-toggle-row"><span>{t("종일 일정")}</span><button type="button" className="all-day-toggle" role="switch" aria-label={t("종일 일정")} aria-checked={Boolean(form.allDay)} onClick={() => setForm((current) => current.allDay ? { ...current, allDay: false, endDate: null, start: '09:00', end: '10:00' } : { ...current, allDay: true, endDate: current.date, start: null, end: null })}><span /></button></div>
      <div className={`schedule-inputs ${form.allDay ? 'all-day-inputs' : ''}`}><label>{form.allDay ? t("시작일") : t("날짜")}<input type="date" required value={form.date} onChange={(event) => { const date = event.target.value; setForm((current) => ({ ...current, date, ...(current.allDay && (!current.endDate || current.endDate < date) ? { endDate: date } : {}) })); }} /></label>{form.allDay ? <label>{t("종료일")}<input type="date" required min={form.date} value={form.endDate || form.date} onChange={(event) => update('endDate', event.target.value)} /></label> : <div className="schedule-time-row"><TimeFields label={t("시작")} value={form.start} onChange={(value) => update('start', value)} /><TimeFields label={t("종료 시각")} value={form.end} onChange={(value) => update('end', value)} /></div>}</div>
      {initial.seriesId && <div className="recurrence-scope"><span>{t("변경 범위")}</span><button type="button" className={scope === 'occurrence' ? 'selected' : ''} onClick={() => { changeScope('occurrence'); }}>{t("이 일정만")}</button><button type="button" className={scope === 'series' ? 'selected' : ''} onClick={() => { changeScope('series'); }}>{t("전체 반복 일정")}</button></div>}
      {scope === 'series' ? <div className="recurrence-settings"><label>{t("반복 방식")}<span className="repeat-select-wrap"><select value={form.recurrence?.kind || (form.recurrence?.unit === 'day' ? 'daily' : form.recurrence ? 'weekly' : 'none')} onChange={(event) => {
        const kind = event.target.value;
        update('recurrence', kind === 'none' ? null : { kind, unit: ({daily:'day',monthly:'month',yearly:'year'})[kind] || 'week', interval: 1, until: '' });
      }}><option value="none">{t("반복 안 함")}</option><option value="daily">{t("매일")}</option><option value="weekly">{t("매주")}</option><option value="monthly">{t("매월")}</option><option value="yearly">{t("매년")}</option><option value="custom">{t("직접 설정")}</option></select></span></label>
      {form.recurrence?.kind === 'custom' && <div className="repeat-custom"><label>{t("반복 간격")}<input type="number" min="1" max="365" required value={form.recurrence.interval} onChange={(event) => update('recurrence', { ...form.recurrence, interval: event.target.value })} /></label><label>{t("단위")}<span className="repeat-select-wrap"><select value={form.recurrence.unit} onChange={(event) => update('recurrence', { ...form.recurrence, unit: event.target.value, weekdays: undefined })}><option value="day">{t("일마다")}</option><option value="week">{t("주마다")}</option><option value="month">{t("개월마다")}</option><option value="year">{t("년마다")}</option></select></span></label></div>}
      {form.recurrence?.kind === 'custom' && form.recurrence.unit === 'week' && <div className="repeat-weekday-field"><span className="repeat-field-label">{t("반복 요일")}</span><div className="repeat-weekdays" role="group" aria-label={t("반복 요일")}>{WEEK.map((day, index) => { const weekdays = form.recurrence.weekdays ?? [new Date(`${form.date}T12:00:00`).getDay()]; return <button key={day} type="button" className={weekdays.includes(index) ? 'selected' : ''} aria-pressed={weekdays.includes(index)} onClick={() => update('recurrence', { ...form.recurrence, weekdays: weekdays.includes(index) ? weekdays.filter((item) => item !== index) : [...weekdays, index] })}>{t(day)}</button>; })}</div></div>}
      {form.recurrence && <label><span>{t("반복 종료일")} <span className="repeat-optional">{t("선택")}</span></span><input type="date" min={form.date} value={form.recurrence.until || ''} onChange={(event) => update('recurrence', { ...form.recurrence, until: event.target.value })} /></label>}</div> : <p className="repeat-note">{t("이 회차만 수정합니다. 반복 규칙은 전체 반복 일정에서 변경할 수 있어요.")}</p>}</>}</div>}
      {error && <p className="form-error" role="alert">{error}</p>}</div>
      <div className="task-dialog-footer">{form.id && !form.outlook && <button type="button" className="delete-button" onClick={() => onDelete(scope==='series' && series ? series : initial, scope)}><Icon name="trash" size={16} /> {t("삭제")}</button>}<span /><button type="button" className="secondary-button" onClick={close}>{t("취소")}</button><button className="primary-button" type="submit">{t("저장")}</button></div>
    </form>
  </section></div>;
}
