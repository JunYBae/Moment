import { useEffect, useState } from 'react';
import { safeWebUrl } from '../notion/notionContent.mjs';
import Icon from '../../components/Icon.jsx';
import CategoryPicker from '../categories/CategoryPicker.jsx';
import TimeFields from './TimeFields.jsx';
import { WEEK, keyOf, mins } from '../../shared/date.mjs';

function reminderSummary(form, sound) {
  if (!form.date) return '일정 날짜와 시작 시간을 정하면 알림을 받을 수 있습니다.';
  if (form.allDay) return '종일 일정은 알림이 없습니다. 종일을 끄고 시간을 지정하세요.';
  if (form.done) return '완료된 일정에는 알림이 울리지 않습니다.';
  if (form.lead === -1) return '이 일정의 알림이 꺼져 있습니다.';
  if (!form.start) return '시작 시간을 선택하세요.';
  const start = new Date(form.date + 'T' + form.start);
  const before = new Date(start.getTime() - (form.lead ?? 10) * 60000);
  const at = before.toTimeString().slice(0,5);
  const lead = before < start ? (keyOf(before) !== form.date ? '전날 ' : '') + at + ' 사전 · ' : '';
  if (!form.recurrence && start.getTime() + 60000 < Date.now()) return '시작 시각이 지나 예정된 알림이 없습니다.';
  return (sound ? '소리와 팝업' : '팝업만') + '  ·  ' + lead + form.start + ' 시작';
}

export default function EventDialog({ sound, initial, pages, openPage, series, categories, managingCategories, onManageCategories, onClose, onSave, onDelete }) {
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
  function close() {
    if (JSON.stringify(form) === JSON.stringify(scope === 'series' && series ? series : initial) || window.confirm('저장하지 않은 변경을 닫을까요?')) onClose();
  }
  function submit(event) {
    event.preventDefault();
    if (!form.title.trim()) return setError('할 일 이름을 입력해 주세요.');
    if (form.date && !form.allDay && (!form.start || !form.end || mins(form.end) <= mins(form.start))) return setError('종료 시간은 시작 시간보다 늦어야 합니다.');
    if (form.date && form.allDay && form.endDate && form.endDate < form.date) return setError('종료일은 시작일과 같거나 이후여야 합니다.');
    if (scope === 'series' && form.recurrence?.until && form.date && form.recurrence.until < form.date) return setError('반복 종료일은 시작일 이후여야 합니다.');
    if (scope === 'series' && form.recurrence?.unit === 'week' && form.recurrence.weekdays && !form.recurrence.weekdays.length) return setError('반복할 요일을 하나 이상 선택해 주세요.');
    onSave({ ...form, title: form.title.trim(), endDate: form.allDay ? form.endDate || form.date : null, recurrence: form.date ? form.recurrence : null }, scope);
  }
  function toggleSchedule() {
    setForm((current) => current.date
      ? { ...current, date: null, endDate: null, start: null, end: null, allDay: false }
      : { ...current, date: keyOf(new Date()), endDate: null, start: '09:00', end: '10:00', allDay: false });
  }
  return <div className="dialog-backdrop" onMouseDown={close}><section className="dialog task-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onMouseDown={(event) => event.stopPropagation()}>
    <form onSubmit={submit}>
      <div className="task-dialog-header"><CategoryPicker categories={categories} value={form.color || 'violet'} onChange={(value) => update('color', value)} /><button type="button" className="category-manage-link" onClick={onManageCategories}>카테고리 관리</button><span className="task-header-spacer" /><button type="button" className="icon-button" aria-label="닫기" onClick={close}><Icon name="close" /></button></div>
      <h2 id="dialog-title" className="sr-only">{form.id ? '할 일 수정' : '새 할 일'}</h2>
      <div className="task-editor-body"><div className="task-title-row"><button type="button" className={`editor-checkbox ${form.done ? 'checked' : ''}`} aria-label={form.done ? '완료 취소' : '완료 표시'} aria-pressed={Boolean(form.done)} onClick={() => update('done', !form.done)}>{form.done && <Icon name="check" size={15} />}</button><input autoFocus aria-label="할 일 이름" className="task-title-input" value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="새 할 일" /></div>
      <textarea aria-label="메모" className="task-note-input" value={form.note || ''} onChange={(event) => update('note', event.target.value)} placeholder="메모 추가" />
      <label className="task-link-row"><span>↗</span><input type="url" value={form.link || ''} onChange={(event) => update('link', event.target.value)} placeholder="링크 추가 (https://...)" aria-label="링크" /></label>
      {safeWebUrl(form.link) && <a className="moment-chip" href={safeWebUrl(form.link)} target="_blank" rel="noreferrer">링크 열기 ↗</a>}
      <div className="details-grid">
        <label>우선순위<select value={form.priority||'보통'} onChange={e=>update('priority',e.target.value)}>{['높음','보통','낮음'].map(p=><option key={p}>{p}</option>)}</select></label>
        <label>마감일<input type="date" value={form.due||''} onChange={e=>update('due',e.target.value)}/></label>
        <label>알림<select aria-describedby="alarm-summary" disabled={!form.date||form.allDay} value={form.lead??10} onChange={e=>update('lead',Number(e.target.value))}>{[-1,0,5,10,15,30,60,120,1440].map(n=><option key={n} value={n}>{n<0?'끄기':!n?'시작 시만':n===1440?'하루 전 + 시작 시':n>=60?n/60+'시간 전 + 시작 시':n+'분 전 + 시작 시'}</option>)}</select></label>
        <label>연결 문서<select value={form.pageId||''} onChange={e=>setForm({...form,pageId:e.target.value,blockId:null})}><option value="">연결 안 함</option>{pages.map(p=><option key={p.id} value={p.id}>{p.title||'제목 없음'}</option>)}</select></label>
      </div>
      <div id="alarm-summary" aria-live="polite">{reminderSummary(form,sound)}</div>
      {pages.some(p=>p.id===form.pageId)&&<button className="moment-chip" type="button" onClick={()=>{if(JSON.stringify(form)===JSON.stringify(initial)||window.confirm('편집 내용을 저장하지 않고 문서를 열까요?')) openPage(form.pageId)}}>연결 문서 열기 ↗</button>}
      <div className="schedule-section"><div className="schedule-heading"><div><Icon name="calendar" size={17} /><strong>일정</strong><span>{form.date ? '시간을 정했어요' : '아직 정해지지 않았어요'}</span></div><button type="button" className="schedule-toggle" aria-pressed={Boolean(form.date)} onClick={toggleSchedule}>{form.date ? '일정 제거' : '+ 일정 추가'}</button></div>
      {form.date && <><div className="all-day-toggle-row"><span>종일 일정</span><button type="button" className="all-day-toggle" role="switch" aria-label="종일 일정" aria-checked={Boolean(form.allDay)} onClick={() => setForm((current) => current.allDay ? { ...current, allDay: false, endDate: null, start: '09:00', end: '10:00' } : { ...current, allDay: true, endDate: current.date, start: null, end: null })}><span /></button></div>
      <div className={`schedule-inputs ${form.allDay ? 'all-day-inputs' : ''}`}><label>{form.allDay ? '시작일' : '날짜'}<input type="date" required value={form.date} onChange={(event) => { const date = event.target.value; setForm((current) => ({ ...current, date, ...(current.allDay && (!current.endDate || current.endDate < date) ? { endDate: date } : {}) })); }} /></label>{form.allDay ? <label>종료일<input type="date" required min={form.date} value={form.endDate || form.date} onChange={(event) => update('endDate', event.target.value)} /></label> : <div className="schedule-time-row"><TimeFields label="시작" value={form.start} onChange={(value) => update('start', value)} /><TimeFields label="종료" value={form.end} onChange={(value) => update('end', value)} /></div>}</div>
      {initial.seriesId && <div className="recurrence-scope"><span>변경 범위</span><button type="button" className={scope === 'occurrence' ? 'selected' : ''} onClick={() => { changeScope('occurrence'); }}>이 일정만</button><button type="button" className={scope === 'series' ? 'selected' : ''} onClick={() => { changeScope('series'); }}>전체 반복 일정</button></div>}
      {scope === 'series' ? <div className="recurrence-settings"><label>반복 방식<span className="repeat-select-wrap"><select value={form.recurrence?.kind || (form.recurrence?.unit === 'day' ? 'daily' : form.recurrence ? 'weekly' : 'none')} onChange={(event) => {
        const kind = event.target.value;
        update('recurrence', kind === 'none' ? null : { kind, unit: ({daily:'day',monthly:'month',yearly:'year'})[kind] || 'week', interval: 1, until: '' });
      }}><option value="none">반복 안 함</option><option value="daily">매일</option><option value="weekly">매주</option><option value="monthly">매월</option><option value="yearly">매년</option><option value="custom">직접 설정</option></select></span></label>
      {form.recurrence?.kind === 'custom' && <div className="repeat-custom"><label>반복 간격<input type="number" min="1" max="365" required value={form.recurrence.interval} onChange={(event) => update('recurrence', { ...form.recurrence, interval: event.target.value })} /></label><label>단위<span className="repeat-select-wrap"><select value={form.recurrence.unit} onChange={(event) => update('recurrence', { ...form.recurrence, unit: event.target.value, weekdays: undefined })}><option value="day">일마다</option><option value="week">주마다</option><option value="month">개월마다</option><option value="year">년마다</option></select></span></label></div>}
      {form.recurrence?.kind === 'custom' && form.recurrence.unit === 'week' && <div className="repeat-weekday-field"><span className="repeat-field-label">반복 요일</span><div className="repeat-weekdays" role="group" aria-label="반복 요일">{WEEK.map((day, index) => { const weekdays = form.recurrence.weekdays ?? [new Date(`${form.date}T12:00:00`).getDay()]; return <button key={day} type="button" className={weekdays.includes(index) ? 'selected' : ''} aria-pressed={weekdays.includes(index)} onClick={() => update('recurrence', { ...form.recurrence, weekdays: weekdays.includes(index) ? weekdays.filter((item) => item !== index) : [...weekdays, index] })}>{day}</button>; })}</div></div>}
      {form.recurrence && <label><span>반복 종료일 <span className="repeat-optional">선택</span></span><input type="date" min={form.date} value={form.recurrence.until || ''} onChange={(event) => update('recurrence', { ...form.recurrence, until: event.target.value })} /></label>}</div> : <p className="repeat-note">이 회차만 수정합니다. 반복 규칙은 전체 반복 일정에서 변경할 수 있어요.</p>}</>}</div>
      {error && <p className="form-error" role="alert">{error}</p>}</div>
      <div className="task-dialog-footer">{form.id && <button type="button" className="delete-button" onClick={() => onDelete(scope==='series' && series ? series : initial, scope)}><Icon name="trash" size={16} /> 삭제</button>}<span /><button type="button" className="secondary-button" onClick={close}>취소</button><button className="primary-button" type="submit">저장</button></div>
    </form>
  </section></div>;
}
