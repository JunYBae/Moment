import { t, locale } from '../../shared/i18n.mjs';
import Icon from '../../components/Icon.jsx';
import MonthCalendar from './MonthCalendar.jsx';
import TimeGrid from './TimeGrid.jsx';
import { CALENDAR_VIEWS } from './calendarViews.mjs';

function CalendarToolbar({ anchor, days, navigate, setAnchor, view, setView, openNew }) {
  const period=view==='작업주' ? days[0] : anchor;
  const end=days.at(-1);
  return <div className="calendar-toolbar">
    <div className="date-nav">
      <div><span className="eyebrow">YOUR CALENDAR</span><h2>{period.toLocaleDateString(locale(),{year:'numeric',month:'long'})}{view==="작업주" && period.getMonth()!==end.getMonth() ? " – "+end.toLocaleDateString(locale(),{month:'long'}):""}</h2></div>
      <div className="nav-controls">
        <button className="icon-button" aria-label={t("이전 기간")} onClick={() => navigate(-1)}><Icon name="left" size={17} /></button>
        <button className="icon-button" aria-label={t("다음 기간")} onClick={() => navigate(1)}><Icon name="right" size={17} /></button>
      </div>
      <button className="today-button" onClick={() => setAnchor(new Date())}>{t("오늘")}</button>
    </div>
    <div className="toolbar-actions">
      <div className="view-switch" aria-label={t("캘린더 보기")}>
        {CALENDAR_VIEWS.map((item) => <button key={item} aria-pressed={view===item} title={item==="작업주"?t("월요일부터 금요일까지"):t(item)} className={view === item ? 'selected' : ''} onClick={() => setView(item)}>{t(item)}</button>)}
      </div>
      <button className="new-event-button" onClick={() => openNew()}><Icon name="plus" size={16} /><span>{t("새 일정")}</span></button>
    </div>
  </div>;
}

export default function CalendarPanel(props) {
  const { view, drag } = props;
  return <main className="calendar-panel" data-resizing-days={drag?.allDayEdge || undefined}>
    <CalendarToolbar {...props} />
    {view === '월간' ? <MonthCalendar {...props} /> : <TimeGrid {...props} />}
    <div className="calendar-hint">
      <span className="hint-dot" />
      {drag?.allDayEdge ? (drag.preview ? t("{} – {} · Esc 취소", drag.preview.date, drag.preview.endDate || drag.preview.date) : t("여기에 놓으면 기간 변경을 취소합니다"))
        : drag?.overInbox ? t("놓으면 TODO로 이동해요") : view === '월간' ? t("날짜를 더블 클릭해 일정을 추가하세요") : t("일정을 TODO로 끌어 시간 지정을 해제할 수 있어요")}
    </div>
  </main>;
}
