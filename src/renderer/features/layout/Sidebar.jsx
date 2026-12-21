import { t, locale } from '../../shared/i18n.mjs';
import PriorityFlag from '../../components/PriorityFlag.jsx';
import Icon from '../../components/Icon.jsx';
import { displayTime } from '../../shared/date.mjs';

const TABS = ['오늘', 'TODO'];
const DATE_OPTIONS = { month: 'long', day: 'numeric', weekday: 'long' };

function TaskRow({ event, color, dimmed, dragging, onToggle, onDrag, onOpen, suppressClick }) {
  return <div className={`task-row draggable ${dimmed ? 'category-dimmed' : ''} ${event.done ? 'done' : ''} ${dragging ? 'dragging' : ''}`}>
    <button className="check-box" style={{ '--event-color': color }} onClick={() => onToggle(event)}
      aria-label={`${event.title} ${event.done ? t("완료 취소") : t("완료")}`}>
      {event.done && <Icon name="check" size={13} />}
    </button>
    <button className="task-content" onPointerDown={(pointer) => onDrag(pointer, event, 'sidebar')}
      onClick={() => { if (!suppressClick.current) onOpen(event); }}>
      <strong><PriorityFlag priority={event.priority} />{event.title}</strong>
      {event.due&&<span className="deadline">{t("마감")} {event.due}</span>}
      <span>{event.date ? (event.allDay ? t("종일") : displayTime(event.start)) : t("일정 미정")}</span>
    </button>
    <button className="task-more" aria-label={t("{} 수정", event.title)} onClick={() => onOpen(event)}>···</button>
  </div>;
}

export default function Sidebar({ tab, setTab, drag, showSearch, setShowSearch, search, setSearch, sidebarEvents,
  now, openInboxTask, openNew, today, isDimmed, colorFor, toggleEvent, startDrag, suppressClick, setDialog }) {
  const inbox = tab === 'TODO';

  function toggleSearch() {
    if (showSearch) setSearch('');
    setShowSearch(!showSearch);
  }

  return <aside className={`sidebar ${drag?.overInbox ? 'inbox-drop-active' : ''}`} data-inbox-drop>
    <div className="sidebar-heading">
      <div><span className="eyebrow">MY SPACE</span><h1>{t("나의 공간")}<span className="heading-dot">.</span></h1></div>
      <button className="icon-button" aria-label={t("일정 검색")} onClick={toggleSearch}><Icon name="search" /></button>
    </div>
    {showSearch && <input className="search-input" autoFocus aria-label={t("일정 검색")} placeholder={t("일정 검색")} value={search} onChange={(event) => setSearch(event.target.value)} />}
    <div className="tabs">
      {TABS.map((item) => <button key={item} type="button" data-inbox-drop={item === 'TODO' ? '' : undefined}
        className={`${tab === item ? 'selected' : ''} ${item === 'TODO' && drag?.overInbox ? 'inbox-drop-active' : ''}`}
        onClick={() => setTab(item)}>{t(item)}</button>)}
    </div>
    <div className="section-heading">
      <div>
        <span className="eyebrow">{inbox ? 'TODO LIST' : 'FOCUS ON TODAY'}</span>
        <h2>{inbox ? 'TODO' : t("오늘의 할 일")}<span className="task-count">{sidebarEvents.length}{t("개")}</span></h2>
      </div>
    </div>
    <p className="section-description">{inbox ? t("시간을 정하지 않은 할 일을 모아두세요") : t("{}의 계획", now.toLocaleDateString(locale(), DATE_OPTIONS))}</p>
    <button className="add-task" onClick={() => inbox ? openInboxTask() : openNew(today)}>
      <span><Icon name="plus" size={16} /></span> {t("새 할 일 추가")} <span className="add-shortcut">+</span>
    </button>
    <div className="task-list">
      {sidebarEvents.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="check" size={19} /></div>
          <strong>{search ? t("검색 결과가 없어요") : t("여유로운 하루네요")}</strong>
          <p>{search ? t("다른 검색어를 입력해 보세요.") : t("새로운 계획을 추가해 보세요.")}</p>
        </div>
      ) : sidebarEvents.map((event) => (
        <TaskRow key={event.id} event={event} color={colorFor(event.color)} dimmed={isDimmed(event)}
          dragging={drag?.active && drag.event?.id === event.id} onToggle={toggleEvent} onDrag={startDrag}
          onOpen={setDialog} suppressClick={suppressClick} />
      ))}
    </div>
  </aside>;
}
