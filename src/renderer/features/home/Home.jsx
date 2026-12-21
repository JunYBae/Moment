import { t, locale } from '../../shared/i18n.mjs';
import PriorityFlag from '../../components/PriorityFlag.jsx';
import { storage } from '../../shared/storage.js';
import { useMemo, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { dashboardEvents } from './dashboard.mjs';
import { keyOf as dateKey, shift, WEEK } from '../../shared/date.mjs';
import { completedActivity } from './activity.mjs';
import { greetings } from './greetings.mjs';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';

const WEEK_COUNT = 53;
function Activity({ events, now }) {
  const today = dateKey(now);
  const { weeks, months, activeDays } = useMemo(() => {
    const start = shift(now, -now.getDay() - (WEEK_COUNT - 1) * 7);
    const dates = Array.from({ length: WEEK_COUNT * 7 }, (_, index) => shift(start, index));
    const { counts } = completedActivity(events, dates.map(dateKey), today);
    const weeks = Array.from({ length: WEEK_COUNT }, (_, week) => dates.slice(week * 7, week * 7 + 7).map((date) => {
      const key = dateKey(date);
      const count = counts.get(key) || 0;
      return { date, key, hidden: key > today && count === 0, count };
    }));
    const months = [];
    for (let week = 0; week < weeks.length; week++) {
      const firstOfMonth = weeks[week].find((day) => day.date.getDate() === 1 && !day.hidden);
      if (firstOfMonth) months.push({ week, label: t("{}월", firstOfMonth.date.getMonth() + 1) });
    }
    return { weeks, months, activeDays: counts.size };
  }, [events, today, locale()]);
  return <section className="home-activity" aria-labelledby="activity-title">
    <div className="home-section-heading"><div><span className="home-kicker">YOUR MOMENTUM</span><h2 id="activity-title">{t("차곡차곡 쌓이는 기록")}</h2><p>{t("최근 53주의 활동을 한눈에 살펴보세요.")}</p></div></div>
    <div className="activity-scroll"><div className="activity-chart">
      <div className="activity-months">{months.map((month) => <span key={month.week} style={{ gridColumn: month.week + 1 }}>{month.label}</span>)}</div>
      <div className="activity-content"><div className="activity-weekdays" aria-hidden="true"><span /><span>{t("월")}</span><span /><span>{t("수")}</span><span /><span>{t("금")}</span><span /></div>
        <div className="activity-grid" role="img" aria-label={t("최근 53주, 활동한 날 {}일", activeDays)}>{weeks.map((week) => <div className="activity-week" key={week[0].key}>{week.map((day) => <span key={day.key} className={`activity-cell level-${day.hidden ? 'future' : Math.min(day.count, 4)}`} title={day.hidden ? '' : t("{} · 완료 {}개", day.key, day.count)} />)}</div>)}</div>
      </div>
      <div className="activity-bottom"><span>{t("일정 날짜를 기준으로 표시됩니다")}</span><div className="activity-legend"><span>{t("적음")}</span>{[0, 1, 2, 3, 4].map((level) => <i className={`activity-cell level-${level}`} key={level} />)}<span>{t("많음")}</span></div></div>
    </div></div>
  </section>;
}

function Agenda({ title, items, openEvent, today, toggle, add }) {
  const [page, setPage] = useState(0);
  const size = 3;
  const pages = Math.ceil(items.length / size);
  const current = Math.max(0, Math.min(page, pages - 1));
  return <section className="home-agenda">
    <div className="plan-title">
      <h2><Icon name={toggle ? 'check' : 'calendar'} size={17} />{title}</h2>
      {add && <button className="moment-chip" aria-label={t("빠른 추가")} onClick={add}><Icon name="plus" size={14} /><span>{t("빠른 추가")}</span></button>}
    </div>
    <div className="home-agenda-list">
      {!items.length && <p>{toggle ? t("오늘 남은 일정이 없습니다.") : t("앞으로 30일간 예정된 일정이 없습니다.")}</p>}
      {items.slice(current * size, (current + 1) * size).map(item => {
        const time = item.start || t("종일");
        const due = toggle && item.due && item.due <= today;
        const label = due ? (item.due === today ? t("오늘 마감") : (t("기한 지남 ·") + " ") + item.due) : time;
        return <div className="plan-row" key={item.id}>
          {toggle && <input type="checkbox" aria-label={item.title + (" " + t("완료"))} checked={false} onChange={() => toggle(item)} />}
          <button className="agenda-item" title={item.title} onClick={() => openEvent(item)}>
            {!toggle && <time dateTime={item.date} className="agenda-date">
              {item.date.slice(5).replace('-', '/')} <span>{t(WEEK[new Date(item.date + 'T12:00:00').getDay()])}</span>
            </time>}
            <span className="agenda-name"><PriorityFlag priority={item.priority} />{item.title}</span>
            <small className={due && item.due < today ? 'late' : ''}>{label}</small>
          </button>
        </div>;
      })}
      {pages > 1 && <div className="home-pager">
        <button aria-label={title + (" " + t("이전"))} disabled={!current} onClick={() => setPage(current - 1)}><Icon name="left" size={14} /></button>
        <span>{current + 1} / {pages}</span>
        <button aria-label={title + (" " + t("다음"))} disabled={current + 1 === pages} onClick={() => setPage(current + 1)}><Icon name="right" size={14} /></button>
      </div>}
    </div>
  </section>;
}

export default function Home({ pages, openPage, openEvent, toggle, add, events, now, onOpenToday, onOpenInbox }) {
  const [name, setName] = useState(() => { try { return storage.getItem(STORAGE_KEYS.userName) || ''; } catch { return ''; } });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [greeting, subtitle] = greetings(now.getHours());
  const today = dateKey(now);
  const { week, remaining, upcoming, todo, pendingToday } = useMemo(() => dashboardEvents(events, today), [events, today]);
  const completed = week.filter(event => event.done).length;
  function saveName(event) {
    event.preventDefault();
    const value = draft.trim().slice(0, 20);
    setName(value);
    try { storage.setItem(STORAGE_KEYS.userName, value); } catch { /* Keep the name for this session. */ }
    setEditing(false);
  }
  return <main className="home-panel"><div className="home-inner">
    <div className="home-topline"><span>MY DASHBOARD</span><span className="home-date">{new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(now)}</span></div>
    <section className="home-welcome"><div><h1>{t("안녕하세요,")} <span>{name || t("사용자")}</span>{t("님.")}<br />{greeting}</h1><p>{subtitle}</p>
      {editing ? <form className="home-name-form" onSubmit={saveName}><label className="sr-only" htmlFor="home-name">{t("사용자 이름")}</label><input id="home-name" autoFocus maxLength={20} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={t("이름을 입력하세요")} /><button type="submit">{t("저장")}</button><button type="button" onClick={() => { setDraft(name); setEditing(false); }}>{t("취소")}</button></form> : <button className="home-name-edit" onClick={() => { setDraft(name); setEditing(true); }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 20 4-.8L19 8.2 15.8 5 4.8 16z" /><path d="m14.8 6 3.2 3.2" /></svg>{name ? t("이름 변경") : t("이름 설정")}</button>}
    </div><div className="home-welcome-art" aria-hidden="true"><span className="orbit orbit-one" /><span className="orbit orbit-two" /><span className="orbit-core">✳</span><i className="orbit-sparkle sparkle-one">✦</i><i className="orbit-sparkle sparkle-two">✧</i></div></section>
    <div className="home-summary">
      <button type="button" className="home-summary-card" onClick={onOpenToday}><span className="summary-label">{t("오늘 남은 일정")}</span><strong>{t("일정 {}개",pendingToday)}</strong><p>{t("오늘의 일정을 확인해요")}</p></button>
      <button type="button" className="home-summary-card" onClick={onOpenInbox}><span className="summary-label">TODO</span><strong>{t("할 일 {}개",todo)}</strong><p>{t("아직 시간을 정하지 않은 일")}</p></button>
    </div>
    <div className="plan-grid">
      <div className="plan-card">
        <Agenda title={t("오늘 할 일과 마감")} items={remaining} openEvent={openEvent} today={today} toggle={toggle} add={add} />
        <Agenda title={t("다가오는 일정")} items={upcoming} openEvent={openEvent} today={today} />
      </div>
      <section className="plan-card"><div className="plan-title"><h2>{t("이번 주 진행률")}</h2>{completed} / {week.length}</div>
      <progress value={completed} max={week.length || 1} aria-label={t("이번 주 진행률")}/>
      <h2>{t("최근 문서")}</h2>{[...pages].sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||'')).slice(0,4).map(p=><button key={p.id} className="result" onClick={()=>openPage(p.id)}><span>{p.title||t("제목 없음")}</span><small>↗</small></button>)}
      {!pages.length&&<p>{t("작성한 문서가 여기에 표시됩니다.")}</p>}</section>
    </div>
    <Activity events={events} now={now} />
  </div></main>;
}
