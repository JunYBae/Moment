const { t, locale, setLanguage, getLanguage } = globalThis.MomentLanguage;
const root = document.documentElement;
const dateLabel = document.querySelector('#date');
const count = document.querySelector('#count');
const list = document.querySelector('#events');
const calendar = document.querySelector('#calendar');
const days = document.querySelector('#calendar-days');
const listTitle = document.querySelector('#list-title');
let payload = null;
let selectedDate = null;
let pendingOnly = false;
let monthDots = true;
const filter=document.querySelector('#remaining');
const progress=document.querySelector('#progress');
const switcher=document.querySelector('#switch');
function action(type,id,date=chosenDate()){
  window.desktopWidget.action({type,id,date});
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function timeLabel(event) {
  if (event.allDay) return t("종일");
  const format = (time) => {
    if (!/^\d{2}:\d{2}$/.test(time || '')) return '';
    const [hour, minute] = time.split(':').map(Number);
    if(getLanguage()==='en') return (hour%12||12)+':'+String(minute).padStart(2,'0')+(hour<12?' AM':' PM');
    return `${hour < 12 ? t("오전") : t("오후")} ${hour % 12 || 12}:${String(minute).padStart(2, '0')}`;
  };
  return [format(event.start), format(event.end)].filter(Boolean).join(' – ') || t("시간 미정");
}

function bindEventMenu(element,event,date) {
  element.addEventListener('contextmenu', e=>{
    e.preventDefault();
    window.desktopWidget.action({type:'context',id:event.id,date});
  });
}

function renderEvents(events, isToday) {
  const done=events.filter(e=>e.done).length;
  progress.value=0;
  progress.max=events.length||1;
  progress.value=done;
  count.textContent=done+' / '+events.length+(" " + t("완료"));
  filter.setAttribute('aria-pressed',String(pendingOnly));
  filter.title=t('미완료만');
  filter.setAttribute('aria-label',filter.title);
  const target=isToday?t("오늘"):getLanguage()==='en'?new Date(selectedDate+'T12:00:00').toLocaleDateString(locale(),{month:'short',day:'numeric'}):Number(selectedDate.slice(5,7))+(getLanguage()==='ja'?'月':'월 ')+Number(selectedDate.slice(8,10))+(getLanguage()==='ja'?'日':'일');
  const hasDue = events.some(event => event.due);
  listTitle.textContent = (isToday ? t("오늘의 일정") : t("{} 일정",target)) + (hasDue ? (" " + t("· 마감")) : '');
  const visible=pendingOnly?events.filter(e=>!e.done):events;
  const previousScroll=list.scrollTop;
  list.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = events.length ? t("모두 완료했어요.") : t("{} 일정이 없습니다.",target);
    list.append(empty);
  }
  const now=new Date(payload.date);
  const clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  // Deadline rows appear first, so the agenda is not in start-time order.
  let next;
  if (isToday) {
    for (const event of visible) {
      if (event.deadlineOnly || event.done || event.allDay || !event.start || event.start <= clock) continue;
      if (!next || event.start < next.start) next = event;
    }
  }
  for (const event of visible) {
    const item = document.createElement('div');
    item.className = `event${event.done ? ' done' : ''}`;
    const marker = document.createElement('span');
    marker.className = 'marker';
    marker.style.backgroundColor = event.color;
    const copy = document.createElement('button');
    copy.className='details';
    copy.dataset.focus='detail-'+event.id;
    copy.title=event.title+(" " + t("· 편집"));
    const actionDate = event.actionDate || chosenDate();
    copy.addEventListener('click',()=>action('detail',event.id,actionDate));
    const title = document.createElement('strong');
    title.textContent = event.title;
    const time = document.createElement('span');
    time.textContent = `${timeLabel(event)}${event.done ? (" " + t("· 완료")) : ''}`;
    const ongoing=isToday&&!event.deadlineOnly&&!event.done&&!event.allDay&&event.start<=clock&&clock<event.end;
    if(ongoing||event===next){
      time.textContent=(ongoing?t("진행 중"):t("다음"))+' · '+time.textContent;
      item.className+=ongoing?' ongoing':' next';
    }
    copy.append(title);
    if (event.due) {
      const badge = document.createElement('span');
      const late = isToday && event.due < chosenDate();
      badge.className = late ? 'deadline overdue' : 'deadline';
      badge.textContent = late ? (t("마감 지남 ·") + " ")+event.due : isToday ? t("오늘 마감") : t("마감일");
      if (event.deadlineOnly && event.done) badge.textContent += (" " + t("· 완료"));
      copy.append(badge);
    }
    if (!event.deadlineOnly) copy.append(time);
    const check=document.createElement('button');
    check.className='widget-check';
    check.textContent=event.done?'✓':'';
    check.dataset.focus='check-'+event.id;
    check.setAttribute('aria-pressed',String(!!event.done));
    check.setAttribute('aria-label',event.title+(event.done?(" " + t("완료 취소")):(" " + t("완료"))));
    check.addEventListener('click',()=>action('toggle',event.id,actionDate));
    bindEventMenu(item,event,actionDate);
    item.append(marker, copy,check);
    list.append(item);
  }
  list.scrollTop=previousScroll;
}

const views = {workweek:'작업주', week:'주간', 'month-view':'월간'};
let view = 'month-view';
function moveWeek(step) {
  // Keep the selected weekday and ask for a new month only across a boundary.
  const date = new Date(selectedDate + 'T12:00:00');
  date.setDate(date.getDate() + step * 7);
  selectedDate = localDateKey(date);
  const {year, month} = payload.calendar;
  const delta = (date.getFullYear() - year) * 12 + date.getMonth() + 1 - month;
  if (delta) window.desktopWidget.changeMonth(Math.sign(delta));
  else redraw();
}

function calendarPeriod(model, today) {
  const monthly = view === 'month-view';
  const work = view === 'workweek';
  const columns = work ? 5 : 7;
  const monthKey = `${model.year}-${String(model.month).padStart(2, '0')}`;
  const monthStart = monthKey + '-01';
  const last = model.days.findLastIndex(day => day.currentMonth);
  const rows = monthly ? Math.ceil((last + 1) / 7) : 1;
  const beforeGrid = selectedDate && selectedDate < model.days[0].date;
  let index = model.days.findIndex(day => day.date === selectedDate);
  if (index < 0 || (monthly && index >= rows * 7)) {
    selectedDate = today.startsWith(monthKey) ? today : monthStart;
    index = model.days.findIndex(day => day.date === selectedDate);
  }
  // A Sunday belongs to the preceding Monday–Friday workweek.
  // When the host reaches its navigation limit, do not request the same month again.
  if (work && index === 0 && !beforeGrid) {
    const monday = new Date(selectedDate + 'T12:00:00');
    monday.setDate(monday.getDate() - 6);
    selectedDate = localDateKey(monday);
    window.desktopWidget.changeMonth(-1);
    return null;
  }
  if (work && index > 0 && index % 7 === 0) index -= 7;
  const firstWeek = monthly ? 0 : Math.floor(index / 7);
  const offset = work ? 1 : 0;
  const first = firstWeek * 7 + offset;
  const visible = model.days.slice(first, first + rows * columns);
  if (!visible.some(day => day.date === selectedDate)) selectedDate = visible[0].date;
  const weeks = model.weeks.slice(firstWeek,firstWeek + rows).map(bars => bars
    .filter(bar => bar.end >= offset && bar.start < columns + offset)
    .map(bar => ({...bar, start:Math.max(0,bar.start-offset), end:Math.min(columns-1,bar.end-offset)})));
  const from = visible[0].date, to = visible.at(-1).date;
  let title = monthly ? t("{}년 {}월", model.year, model.month) : t("{}년 {}월", from.slice(0,4), Number(from.slice(5,7)));
  calendar.dataset.crossYear = String(!monthly && from.slice(0,4) !== to.slice(0,4));
  if (!monthly && from.slice(0,7) !== to.slice(0,7)) {
    const year = from.slice(0,4) === to.slice(0,4) ? '' : to.slice(0,4) + (getLanguage()==='ja'?'年':'년 ');
    title += (" " + t("– {}{}월", year, Number(to.slice(5,7))));
  }
  if (getLanguage()==='en') {
    const month = d=>new Date(d+'T12:00:00').toLocaleDateString(locale(),{month:'short',year:'numeric'});
    title = monthly ? new Date(model.year,model.month-1,1).toLocaleDateString(locale(),{month:'short',year:'numeric'}) :
      month(from)+(from.slice(0,7)===to.slice(0,7)?'':' – '+month(to));
  }
  document.querySelector('#month').textContent=title;
  calendar.setAttribute('aria-label', t(views[view]) + (" " + t("달력")));
  document.querySelector('#previous-month').setAttribute('aria-label', monthly ? t("이전 달") : t("이전 주"));
  document.querySelector('#next-month').setAttribute('aria-label', monthly ? t("다음 달") : t("다음 주"));
  for (const id of Object.keys(views)) document.querySelector('#' + id).setAttribute('aria-pressed', String(id === view));
  root.dataset.view = view;
  // Adjacent-month cells do not change a monthly banner. Weeks follow the selected day.
  const month=monthly ? model.month : Number(selectedDate.slice(5,7));
  calendar.dataset.season=['winter','spring','summer','autumn'][Math.floor(month % 12 / 3)];
  calendar.style.setProperty('--columns',columns);
  calendar.style.setProperty('--weeks',rows);
  return {visible, weeks, columns, monthly, rows};
}

const timeline = document.querySelector('#timeline');
const hourHeight = 36;

function selectDay(date) {
  selectedDate = date;
  list.scrollTop = 0;
  redraw();
}

function renderTimeline(visible, today, now) {
  const scroll = timeline.hidden ? 9 * hourHeight : timeline.scrollTop;
  timeline.hidden = false;
  timeline.style.setProperty('--hour', hourHeight + 'px');
  const grid = document.createElement('div');
  grid.className = 'time-grid';
  const labels = document.createElement('div');
  labels.className = 'hours';
  for (let hour = 0; hour < 24; hour++) {
    const label = document.createElement('span');
    label.textContent = String(hour).padStart(2,'0') + ':00';
    labels.append(label);
  }
  grid.append(labels);
  for (const day of visible) {
    const column = document.createElement('div');
    column.className = 'time-column';
    column.dataset.selected = String(day.date === selectedDate);
    column.addEventListener('click', () => selectDay(day.date));
    for (const event of day.events) {
      if (!event.slot) continue;
      const {top, duration, column:index, columns, start, end} = event.slot;
      const block = document.createElement('button');
      block.type = 'button';
      block.dataset.focus = 'slot-' + day.date + '-' + event.id;
      block.className = 'time-event' + (event.done ? ' done' : '');
      block.style.setProperty('--event-color',event.color);
      block.style.top = top / 60 * hourHeight + 'px';
      block.style.height = duration / 60 * hourHeight + 'px';
      block.style.left = index * 100 / columns + '%';
      block.style.width = 100 / columns + '%';
      block.title = start + ' – ' + end + ' · ' + event.title;
      block.setAttribute('aria-label',day.date + ' ' + block.title);
      const name = document.createElement('strong');
      name.textContent = event.title;
      const time = document.createElement('span');
      time.textContent = start;
      block.append(name, time);
      bindEventMenu(block,event,day.date);
      column.append(block);
    }
    if (day.date === today) {
      const line = document.createElement('div');
      line.className = 'current-time';
      line.style.top = (now.getHours() + now.getMinutes() / 60) * hourHeight + 'px';
      column.append(line);
    }
    grid.append(column);
  }
  timeline.replaceChildren(grid);
  timeline.scrollTop = scroll;
}

function render() {
  if (!payload) return;
  const { theme, date, layout } = payload;
  const today = localDateKey(new Date(date));
  root.dataset.theme = theme;
  root.dataset.palette=payload.palette||theme||'dark';
  root.style.setProperty('--accent',payload.accentText || '');
  const mode=layout==='calendar'?t("목록"):t("달력");
  switcher.title=getLanguage()==='en'?'Switch to '+mode:mode+(" " + t("보기로 전환"));
  switcher.setAttribute('aria-label',switcher.title);
  root.dataset.layout = layout;
  document.querySelector('#title').textContent = window.desktopWidget.development ? 'Moment Dev' : t("Moment");
  dateLabel.textContent = new Intl.DateTimeFormat(locale(), { month: 'short', day: 'numeric', weekday: getLanguage()==='en'?'short':'long' }).format(new Date(date));
  calendar.hidden = layout !== 'calendar';
  if (layout !== 'calendar' || !payload.calendar) {
    renderEvents(payload.events, true);
    return;
  }
  const model = payload.calendar;
  const period = calendarPeriod(model, today);
  if (!period) return;
  const {visible, weeks, columns, monthly, rows} = period;
  days.replaceChildren();
  if (monthly) timeline.hidden = true;
  const lanesShown = Math.min(2, weeks[0].reduce((count, bar) => Math.max(count, bar.lane + 1), 1));
  days.style.setProperty('--lanes', lanesShown);
  const height = days.clientHeight || 380;
  const cellWidth=days.clientWidth / columns;
  const dotLimit=cellWidth < 44 ? 3 : 5;
  const monthCapacity = cellWidth < 40 ? 0 : Math.max(0, Math.floor((height / rows - 28) / 18));
  const dotsOnly = monthly && monthDots;
  const capacity = dotsOnly ? 0 : monthly ? monthCapacity : lanesShown;
  const compact = capacity === 0;
  days.dataset.compact = String(compact);
  for (const [index, day] of visible.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.focus = day.date;
    button.title = [day.date, ...day.events.map(event => event.title)].join('\n');
    button.className = `month-cell${monthly && !day.currentMonth ? ' outside' : ''}${day.date === selectedDate ? ' selected' : ''}`;
    const col = index % columns;
    const row = Math.floor(index / columns);
    button.style.gridColumn = String(col + 1);
    button.style.gridRow = String(row + 1);
    button.setAttribute('aria-label', t("{} 일정 {}개", day.date, day.events.length));
    button.setAttribute('aria-pressed', String(day.date === selectedDate));
    const dateNumber = document.createElement('span');
    dateNumber.className = `month-date${day.date === today ? ' today' : ''}`;
    dateNumber.textContent = String(day.day);
    button.append(dateNumber);
    button.addEventListener('click', () => selectDay(day.date));
    days.append(button);
    if (dotsOnly) {
      const dots=document.createElement('span');
      dots.className='month-dots';
      for (const event of day.events.slice(0,dotLimit)) {
        const dot=document.createElement('span');
        dot.className='event-dot';
        dot.style.setProperty('--event-color',event.color);
        dot.title=event.title;
        bindEventMenu(dot,event,day.date);
        dots.append(dot);
      }
      button.append(dots);
      continue;
    }
    if (day.events.length) button.style.setProperty('--dot',day.events[0].color);
    const bars = weeks[row].filter(bar => bar.start <= col && bar.end >= col && bar.lane < capacity);
    const lanes = bars.reduce((max, bar) => Math.max(max, bar.lane + 1), 0);
    const entries = document.createElement('span');
    entries.className = 'month-entries';
    entries.style.paddingTop = `${lanes * 18}px`;
    const timed = monthly ? day.events.filter(event => !event.allDay).slice(0,Math.max(0,capacity - lanes)) : [];
    for (const event of timed) {
      const item = document.createElement('span');
      item.className = `month-entry${event.done ? ' done' : ''}`;
      item.style.setProperty('--event-color',event.color);
      item.textContent = event.title;
      item.title = timeLabel(event) + ' · ' + event.title;
      bindEventMenu(item,event,day.date);
      entries.append(item);
    }
    const remaining = (monthly ? day.events : day.events.filter(event => event.allDay)).length - bars.length - timed.length;
    if (remaining > 0 && !compact) {
      const more = document.createElement('span');
      more.className = 'month-more';
      more.textContent = '+' + remaining;
      entries.append(more);
    }
    button.append(entries);
  }
  if (!dotsOnly) for (const [week, bars] of weeks.entries()) {
    const layer = document.createElement('div');
    layer.className = 'month-bars';
    layer.style.gridRow = String(week + 1);
    for (const bar of bars.filter((item) => item.lane < capacity)) {
      const item = document.createElement('span');
      item.className = `month-bar${bar.event.done ? ' done' : ''}`;
      item.style.gridColumn = `${bar.start + 1} / ${bar.end + 2}`;
      item.style.gridRow = String(bar.lane + 1);
      item.style.setProperty('--event-color', bar.event.color);
      item.textContent = bar.event.title;
      item.title = bar.event.title;
      const first = week * columns + bar.start;
      bindEventMenu(item,bar.event,visible[first].date);
      item.addEventListener('click',e=>{
        const rect = item.getBoundingClientRect();
        const count = bar.end - bar.start + 1;
        const index = Math.floor((e.clientX - rect.left) * count / rect.width);
        selectDay(visible[first + Math.max(0, Math.min(count-1,index))].date);
      });
      layer.append(item);
    }
    days.append(layer);
  }
  if (!monthly) renderTimeline(visible, today, new Date(date));
  const chosen = model.days.find((day) => day.date === selectedDate);
  renderEvents(chosen?.agenda || chosen?.events || [], selectedDate === today);
}

function chosenDate(){
  return payload?.layout==='calendar'&&selectedDate?selectedDate:localDateKey(new Date(payload?.date||Date.now()));
}
document.querySelector('#quick').addEventListener('click', () => action('create'));
function redraw(){
  const focus=document.activeElement?.dataset?.focus;
  render();
  if(focus){
    const replacement=Array.from(document.querySelectorAll('[data-focus]')).find(el=>el.dataset.focus===focus);
    (replacement||filter).focus({preventScroll:true});
  }
}
filter.addEventListener('click',()=>{pendingOnly=!pendingOnly;list.scrollTop=0;redraw()});
switcher.addEventListener('click',()=>action('layout'));
for (const id of Object.keys(views)) {
  document.querySelector('#' + id).addEventListener('click', () => {
    if (id === view) return;
    view = id;
    list.scrollTop = 0;
    if (view === 'month-view') moveWeek(0);
    else redraw();
  });
}
function navigate(step) {
  list.scrollTop = 0;
  if (step && view !== 'month-view') return moveWeek(step);
  selectedDate = null;
  window.desktopWidget.changeMonth(step);
}
document.querySelector('#today').addEventListener('click', () => navigate(0));
document.querySelector('#previous-month').addEventListener('click', () => navigate(-1));
document.querySelector('#next-month').addEventListener('click', () => navigate(1));
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => {
    if (days.clientHeight && payload?.layout === 'calendar') redraw();
  }).observe(days);
}
// Capture only static markup, before any calendar or user content is rendered.
const widgetLabels = [];
for (const el of document.querySelectorAll?.('title,header *,#content *') || []) {
  for (const node of el.childNodes) {
    if (node.nodeType===3 && /[가-힣]/.test(node.data)) {
      const key=node.data.trim();
      widgetLabels.push(()=>{node.data=t(key);});
    }
  }
  for(const attr of ['aria-label','title']) {
    const key=el.getAttribute(attr);
    if(key) widgetLabels.push(()=>el.setAttribute(attr,t(key)));
  }
}
function updatePinLabel() {
  pin.title = pinned ? t("항상 위 고정 해제") : t("항상 위 고정");
  pin.setAttribute('aria-label',pin.title);
}
const favorites=document.querySelector('#favorites');
let showFavorites=true;
const marks={
  folder:'M3 6Q3 4 5 4H10L12 7H19Q21 7 21 9V18Q21 20 19 20H5Q3 20 3 18Z',
  globe:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12a4 9 0 1 0 8 0a4 9 0 1 0-8 0M3 12h18',
  note:'M5 3h10l4 4v14H5ZM9 11h6M9 15h5',
  star:'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.2-.9Z',
  calendar:'M3 5h18v16H3ZM7 3v5M17 3v5M3 11h18',
  home:'M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10',
};
let draggedFavorite=null;
let insertTarget=null;
function clearFavoriteMarker() {
  if (insertTarget) delete insertTarget.dataset.insert;
  insertTarget=null;
}
function endFavoriteDrag() {
  clearFavoriteMarker();
  if (draggedFavorite) delete draggedFavorite.button.dataset.dragging;
  draggedFavorite=null;
}
function enableFavoriteDrag(button,id) {
  button.draggable=true;
  button.addEventListener('dragstart',event=>{
    endFavoriteDrag();
    draggedFavorite={button,id};
    event.dataTransfer.effectAllowed='move';
    event.dataTransfer.setData('application/x-moment-favorite','move');
    button.dataset.dragging='true';
  });
  button.addEventListener('dragend',endFavoriteDrag);
  function isAfter(event) {
    const rect=button.getBoundingClientRect();
    return event.clientY>=rect.top+rect.height/2;
  }
  button.addEventListener('dragover',event=>{
    if (!draggedFavorite || draggedFavorite.id===id) return;
    event.preventDefault();
    event.dataTransfer.dropEffect='move';
    if (insertTarget!==button) clearFavoriteMarker();
    insertTarget=button;
    button.dataset.insert=isAfter(event)?'after':'before';
  });
  button.addEventListener('dragleave',event=>{
    if (insertTarget===button && !button.contains(event.relatedTarget)) clearFavoriteMarker();
  });
  button.addEventListener('drop',event=>{
    if (!draggedFavorite) return;
    event.preventDefault();
    const source=draggedFavorite.id;
    endFavoriteDrag();
    if (source!==id) window.desktopWidget.action({type:'favorite-move',date:chosenDate(),id:source,targetId:id,after:isAfter(event)});
  });
}
function renderFavorites(items) {
  endFavoriteDrag();
  favorites.setAttribute('aria-label',t('즐겨찾기'));
  favorites.hidden=!showFavorites || !items.length;
  if (!items.length) {favorites.replaceChildren();return;}
  const add=document.createElement('button');
  add.id='favorite-add';
  add.title=t('즐겨찾기 추가');
  add.setAttribute('aria-label',add.title);
  const plus=document.createElement('span');
  plus.textContent=t('추가');
  add.append(plus);
  add.addEventListener('click',()=>action('add-favorite'));
  favorites.replaceChildren(...items.map(item=>{
    const button=document.createElement('button');
    const label=document.createElement('span');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    const fallback=item.type==='url'?'globe':item.type==='file'?'note':'folder';
    path.setAttribute('d',marks[Object.hasOwn(marks,item.icon)?item.icon:fallback]);
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.append(path);
    button.style.setProperty('--tint',item.color);
    button.setAttribute('aria-label',item.name);
    button.title=item.name;
    // Prefer word boundaries in file names like DesignArchive2026.
    const parts=item.name.split(/(?<=[a-z])(?=[A-Z])|(?<=[A-Za-z가-힣])(?=\d)|(?<=[_./])(?=\S)/);
    parts.forEach((part,index)=>{
      if (index) label.append(document.createElement('wbr'));
      label.append(part);
    });
    if (item.customIcon) {
      const image=document.createElement('img');
      image.alt='';
      image.draggable=false;
      image.onerror=()=>image.replaceWith(svg);
      image.src='data:image/png;base64,'+item.customIcon;
      button.append(image,label);
    } else button.append(svg,label);
    if (items.length>1) enableFavoriteDrag(button,item.id);
    button.addEventListener('contextmenu',event=>{
      event.preventDefault();
      action('favorite-context',item.id);
    });
    button.addEventListener('click',async()=>{
      const ok=await window.desktopWidget.openFavorite(item.id).catch(()=>false);
      button.dataset.error=String(!ok);
      button.title=ok?item.name:t('바로가기를 열 수 없습니다. 편집에서 경로를 확인하세요.');
    });
    return button;
  }),add);
}
window.desktopWidget.onUpdate(next=>{
  if (next.language && next.language!==getLanguage()) {
    setLanguage(next.language);
    widgetLabels.forEach(apply=>apply());
    fold.title=folded?t('위젯 펼치기'):t('위젯 접기');
    fold.setAttribute('aria-label',fold.title);
    updatePinLabel();
  }
  if(payload && (payload.layout!==next.layout || selectedDate===localDateKey(new Date(payload.date)) &&
    localDateKey(new Date(next.date))!==selectedDate)) selectedDate=null;
  payload=next;
  renderFavorites(next.favorites || []);
  redraw();
});
document.querySelector('#open').addEventListener('click', () => window.desktopWidget.action({type:'date',date:chosenDate()}));
document.querySelector('#hide').addEventListener('click', () => window.desktopWidget.hide());

const pin = document.querySelector('#pin');
const fold = document.querySelector('#fold');
const shade = document.querySelector('#shade');
const panel = document.querySelector('#opacity-panel');
const opacity = document.querySelector('#opacity');
const percent = document.querySelector('#percent');
let pinned = false;
let folded = false;

function showOpacity(open) {
  panel.hidden = !open;
  shade.setAttribute('aria-expanded', String(open));
  (open ? opacity : shade).focus();
}
shade.addEventListener('click', () => showOpacity(true));
document.querySelector('#done').addEventListener('click', () => showOpacity(false));
panel.addEventListener('keydown', event => {
  if (event.key === 'Escape' || event.key === 'Enter') {
    event.preventDefault();
    showOpacity(false);
  }
});
panel.addEventListener('focusout', event => {
  if (!panel.hidden && !panel.contains(event.relatedTarget)) {
    panel.hidden = true;
    shade.setAttribute('aria-expanded', 'false');
  }
});
opacity.addEventListener('input', () => {
  percent.textContent = opacity.value + '%';
  window.desktopWidget.control('opacity', Number(opacity.value));
});
pin.addEventListener('click', () => window.desktopWidget.control('pinned', !pinned));
fold.addEventListener('click', () => window.desktopWidget.control('collapsed', !folded));
window.desktopWidget.onControls(state => {
  const changed=monthDots!==(state.monthDots!==false) || showFavorites!==(state.favorites!==false);
  monthDots=state.monthDots!==false;
  showFavorites=state.favorites!==false;
  favorites.hidden=!showFavorites || !payload?.favorites?.length;
  pinned = state.pinned;
  folded = state.collapsed;
  if (folded || favorites.hidden) endFavoriteDrag();
  pin.setAttribute('aria-pressed', String(pinned));
  updatePinLabel();
  root.dataset.folded = String(folded);
  root.dataset.upward = String(!!state.upward);
  fold.title = folded ? t("위젯 펼치기") : t("위젯 접기");
  fold.setAttribute('aria-label', fold.title);
  fold.setAttribute('aria-expanded', String(!folded));
  if (Number(opacity.value)!==state.opacity) opacity.value=String(state.opacity);
  percent.textContent=state.opacity+'%';
  if(changed && payload?.layout==='calendar' && view==='month-view') redraw();
});
