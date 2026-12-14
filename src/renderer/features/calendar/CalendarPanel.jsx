import Icon from '../../components/Icon.jsx';
import MonthCalendar from './MonthCalendar.jsx';
import TimeGrid from './TimeGrid.jsx';
import { CALENDAR_VIEWS } from './calendarViews.mjs';

function CalendarToolbar({ anchor, days, navigate, setAnchor, view, setView, openNew }) {
  const period=view==='작업주' ? days[0] : anchor;
  const end=days.at(-1);
  return <div className="calendar-toolbar">
    <div className="date-nav">
      <div><span className="eyebrow">YOUR CALENDAR</span><h2>{period.getFullYear()}년 {period.getMonth() + 1}월{view==="작업주" && period.getMonth()!==end.getMonth() ? " – "+(end.getMonth()+1)+"월":""}</h2></div>
      <div className="nav-controls">
        <button className="icon-button" aria-label="이전 기간" onClick={() => navigate(-1)}><Icon name="left" size={17} /></button>
        <button className="icon-button" aria-label="다음 기간" onClick={() => navigate(1)}><Icon name="right" size={17} /></button>
      </div>
      <button className="today-button" onClick={() => setAnchor(new Date())}>오늘</button>
    </div>
    <div className="toolbar-actions">
      <div className="view-switch" aria-label="캘린더 보기">
        {CALENDAR_VIEWS.map((item) => <button key={item} aria-pressed={view===item} title={item==="작업주"?"월요일부터 금요일까지":item} className={view === item ? 'selected' : ''} onClick={() => setView(item)}>{item}</button>)}
      </div>
      <button className="new-event-button" onClick={() => openNew()}><Icon name="plus" size={16} /><span>새 일정</span></button>
    </div>
  </div>;
}

export default function CalendarPanel(props) {
  const { view, drag } = props;
  return <main className="calendar-panel">
    <CalendarToolbar {...props} />
    {view === '월간' ? <MonthCalendar {...props} /> : <TimeGrid {...props} />}
    <div className="calendar-hint">
      <span className="hint-dot" />
      {drag?.overInbox ? '놓으면 TODO로 이동해요' : view === '월간' ? '날짜를 더블 클릭해 일정을 추가하세요' : '일정을 TODO로 끌어 시간 지정을 해제할 수 있어요'}
    </div>
  </main>;
}
