import { createPortal } from 'react-dom';
import { ask } from '../../components/NoticeDialog.jsx';
import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { t, locale } from '../../shared/i18n.mjs';
import PriorityFlag from '../../components/PriorityFlag.jsx';
import Icon from '../../components/Icon.jsx';
import { displayTime } from '../../shared/date.mjs';

const TABS = ['오늘', 'TODO'];
const DATE_OPTIONS = { month: 'long', day: 'numeric', weekday: 'long' };

function TaskMenu({ anchor, event, close, onOpen, onDelete }) {
  const menu = useRef(null);
  const [scope, setScope] = useState(false);
  useLayoutEffect(() => {
    const node = menu.current;
    node.style.left = Math.max(6, Math.min(anchor.x, window.innerWidth - node.offsetWidth - 6)) + 'px';
    node.style.top = Math.max(6, Math.min(anchor.y, window.innerHeight - node.offsetHeight - 6)) + 'px';
    node.querySelector('button').focus({preventScroll:true});
  }, [anchor, scope]);
  useEffect(() => {
    const dismiss = () => close();
    const outside = e => { if (!menu.current?.contains(e.target)) dismiss(); };
    const scrolled = e => { if (e.target.contains(anchor.trigger)) dismiss(); };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', scrolled, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', scrolled, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('blur', dismiss);
    };
  }, [close, anchor]);

  async function remove(range) {
    close();
    if (event.outlook) return;
    if (!(range === 'series' && event.recurrence) && !await ask({
      title: range === 'occurrence' ? t('이 날짜의 일정만 삭제할까요?') : t('이 일정을 삭제할까요?'),
      subject:event.title, danger:true, icon:'trash', accept:t('삭제'),
    })) return;
    onDelete(event,range);
  }

  function keys(e) {
    e.stopPropagation();
    if (e.key === 'Escape') {
      if (scope) setScope(false);
      else { close(); anchor.trigger.focus({preventScroll:true}); }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const buttons = [...menu.current.querySelectorAll('button:not(:disabled)')];
      const step = e.key === 'ArrowDown' ? 1 : -1;
      buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length].focus();
    }
  }

  return createPortal(<div ref={menu} className="task-context" role="menu" aria-label={event.title}
    onKeyDown={keys} onBlur={e=>{if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close();}}
    onContextMenu={e=>e.preventDefault()}>
    {scope ? <>
      <button role="menuitem" onClick={()=>remove('occurrence')}>{t('이 일정만')}</button>
      <button role="menuitem" className="danger" onClick={()=>remove('series')}>{t('전체 반복 일정')}</button>
    </> : <>
      <button role="menuitem" onClick={()=>{close();onOpen(event);}}><Icon name="edit" size={16}/>{t('수정')}</button>
      <button role="menuitem" className="danger" disabled={!!event.outlook}
        onClick={()=>event.seriesId ? setScope(true) : remove('series')}>
        <Icon name="trash" size={16}/>{t('삭제')}{event.seriesId && !event.outlook && <Icon name="right" size={14}/>}
      </button>
    </>}
  </div>,document.body);
}

function TaskRow({ onMenu, leaving, compact, event, color, dimmed, dragging, onToggle, onDrag, onOpen, suppressClick }) {
  return <div onContextMenu={e=>onMenu(e,event)} className={`task-row draggable ${leaving ? 'todo-leaving' : ''} ${dimmed ? 'category-dimmed' : ''} ${event.done ? 'done' : ''} ${dragging ? 'dragging' : ''}`}>
    <button className="check-box" style={{ '--event-color': color }} onClick={() => onToggle(event)}
      aria-label={`${event.title} ${event.done ? t("완료 취소") : t("완료")}`}>
      {event.done && <Icon name="check" size={13} />}
    </button>
    <button className="task-content" onPointerDown={(pointer) => onDrag(pointer, event, 'sidebar')}
      onClick={() => { if (!suppressClick.current) onOpen(event); }}>
      <strong><PriorityFlag priority={event.priority} />{event.title}</strong>
      {event.due&&<span className="deadline">{t("마감")} {event.due}</span>}
      {!compact && <span>{event.date ? (event.allDay ? t("종일") : displayTime(event.start)) : t("일정 미정")}</span>}
    </button>
    <button className="task-more" aria-label={t("{} 수정", event.title)} onClick={() => onOpen(event)}>···</button>
  </div>;
}

const ROW_HEIGHT = 48;
const WINDOW_ROWS = 9; // Four visible rows plus overscan on both sides.

function CompletedTasks({ items, renderTask }) {
  const [expanded, setExpanded] = useState(false);
  const [offset, setOffset] = useState(0);
  const start = Math.min(Math.max(0, items.length - WINDOW_ROWS), Math.max(0, offset - 2));
  return <section className="todo-history">
    <button type="button" className="todo-disclosure" aria-expanded={expanded}
      aria-controls={expanded ? 'completed-tasks' : undefined}
      onClick={() => { setExpanded(!expanded); setOffset(0); }}>
      <span className="todo-badge"><Icon name="check" size={14} /></span>
      <span>{t('완료된 할 일')}</span><span className="todo-total">{items.length}</span>
      <Icon name="right" size={16} />
    </button>
    {expanded && <div id="completed-tasks" style={{'--todo-row':ROW_HEIGHT+'px'}} tabIndex={0} role="region" aria-label={t('완료된 할 일')}
      onScroll={e => setOffset(Math.floor(e.currentTarget.scrollTop / ROW_HEIGHT))}>
      <div style={{height:items.length * ROW_HEIGHT, paddingTop:start * ROW_HEIGHT, boxSizing:'border-box'}}>
        {items.slice(start, start + WINDOW_ROWS).map(item => renderTask(item, true))}
      </div>
    </div>}
  </section>;
}

export default function Sidebar({ onDelete, tab, setTab, drag, showSearch, setShowSearch, search, setSearch, sidebarEvents,
  now, openInboxTask, openNew, today, isDimmed, colorFor, toggleEvent, startDrag, suppressClick, setDialog }) {
  const inbox = tab === 'TODO';
  const [menu, setMenu] = useState(null);
  const target = menu && sidebarEvents.find(item=>item.id===menu.id);
  function openMenu(e, event) {
    e.preventDefault();
    const trigger = e.currentTarget.querySelector('.task-content');
    const rect = trigger.getBoundingClientRect();
    const keyboard = e.clientX === 0 && e.clientY === 0;
    setMenu({id:event.id, trigger, x:keyboard?rect.left:e.clientX, y:keyboard?rect.bottom:e.clientY});
  }

  const [leaving, setLeaving] = useState(new Map());
  const timers = useRef(new Map());
  useEffect(() => {
    const pending = timers.current;
    return () => { pending.forEach(clearTimeout); pending.clear(); };
  }, []);

  const active = [], completed = [];
  sidebarEvents.forEach(event => {
    if (inbox && event.done) completed.push(event);
    else active.push(event);
  });
  const count = active.length;
  if (inbox && leaving.size) {
    // Keep checked rows at their previous positions only during the exit animation.
    for (const [id, index] of leaving) {
      const at = completed.findIndex(event => event.id === id);
      if (at >= 0) active.splice(index, 0, ...completed.splice(at, 1));
    }
  }

  function finish(id) {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setLeaving(current => {
      const next = new Map(current);
      next.delete(id);
      return next;
    });
  }

  function toggle(event) {
    if (leaving.has(event.id)) finish(event.id);
    else if (!event.done && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const index = active.indexOf(event);
      setLeaving(current => new Map(current).set(event.id, index));
      timers.current.set(event.id, setTimeout(() => finish(event.id), 300));
    }
    toggleEvent(event);
  }

  function renderTask(event, compact = false) {
    return <TaskRow onMenu={openMenu} key={event.id} event={event} color={colorFor(event.color)} dimmed={isDimmed(event)}
      leaving={inbox && event.done && leaving.has(event.id)} compact={compact}
      dragging={drag?.active && drag.event?.id === event.id} onToggle={inbox ? toggle : toggleEvent} onDrag={startDrag}
      onOpen={setDialog} suppressClick={suppressClick} />;
  }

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
        <h2>{inbox ? 'TODO' : t("오늘의 할 일")}<span className="task-count">{count}{t("개")}</span></h2>
      </div>
    </div>
    <p className="section-description">{inbox ? t("시간을 정하지 않은 할 일을 모아두세요") : t("{}의 계획", now.toLocaleDateString(locale(), DATE_OPTIONS))}</p>
    <button className="add-task" onClick={() => inbox ? openInboxTask() : openNew(today)}>
      <span><Icon name="plus" size={16} /></span> {t("새 할 일 추가")} <span className="add-shortcut">+</span>
    </button>
    <div className="task-list">
      {active.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="check" size={19} /></div>
          <strong>{completed.length ? t("모두 완료했어요.") : search ? t("검색 결과가 없어요") : t("여유로운 하루네요")}</strong>
          {!completed.length && <p>{search ? t("다른 검색어를 입력해 보세요.") : t("새로운 계획을 추가해 보세요.")}</p>}
        </div>
      ) : active.map(event => renderTask(event))}
    </div>
    {completed.length > 0 && <CompletedTasks items={completed} renderTask={renderTask} />}
    {target && <TaskMenu key={target.id} anchor={menu} event={target} close={()=>setMenu(null)} onOpen={setDialog} onDelete={onDelete} />}
  </aside>;
}
