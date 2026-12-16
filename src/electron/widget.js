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
const filter=document.querySelector('#remaining');
const progress=document.querySelector('#progress');
const switcher=document.querySelector('#switch');
const task=document.querySelector('#task');
function action(type,id){
  window.desktopWidget.action({type,id,date:chosenDate()});
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function timeLabel(event) {
  if (event.allDay) return '종일';
  const format = (time) => {
    if (!/^\d{2}:\d{2}$/.test(time || '')) return '';
    const [hour, minute] = time.split(':').map(Number);
    return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${String(minute).padStart(2, '0')}`;
  };
  return [format(event.start), format(event.end)].filter(Boolean).join(' – ') || '시간 미정';
}

function renderEvents(events, isToday) {
  const done=events.filter(e=>e.done).length;
  progress.value=0;
  progress.max=events.length||1;
  progress.value=done;
  count.textContent=done+' / '+events.length+' 완료';
  filter.setAttribute('aria-pressed',String(pendingOnly));
  filter.textContent=pendingOnly?'✓ 미완료만':'미완료만';
  const target=isToday?'오늘':Number(selectedDate.slice(5,7))+'월 '+Number(selectedDate.slice(8,10))+'일';
  task.placeholder=target+' 종일 일정 추가';
  task.setAttribute('aria-label',task.placeholder);
  const visible=pendingOnly?events.filter(e=>!e.done):events;
  const previousScroll=list.scrollTop;
  list.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = events.length ? '모든 일정을 완료했어요.' : target+' 일정이 없습니다.';
    list.append(empty);
  }
  const now=new Date(payload.date);
  const clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  const next=isToday&&visible.find(e=>!e.done&&!e.allDay&&e.start>clock);
  for (const event of visible) {
    const item = document.createElement('div');
    item.className = `event${event.done ? ' done' : ''}`;
    const marker = document.createElement('span');
    marker.className = 'marker';
    marker.style.backgroundColor = event.color;
    const copy = document.createElement('button');
    copy.className='details';
    copy.dataset.focus='detail-'+event.id;
    copy.title=event.title+' · 편집';
    copy.addEventListener('click',()=>action('detail',event.id));
    const title = document.createElement('strong');
    title.textContent = event.title;
    const time = document.createElement('span');
    time.textContent = `${timeLabel(event)}${event.done ? ' · 완료' : ''}`;
    const ongoing=isToday&&!event.done&&!event.allDay&&event.start<=clock&&clock<event.end;
    if(ongoing||event===next){
      time.textContent=(ongoing?'진행 중':'다음')+' · '+time.textContent;
      item.className+=ongoing?' ongoing':' next';
    }
    copy.append(title, time);
    const check=document.createElement('button');
    check.className='widget-check';
    check.textContent=event.done?'✓':'';
    check.dataset.focus='check-'+event.id;
    check.setAttribute('aria-pressed',String(!!event.done));
    check.setAttribute('aria-label',event.title+(event.done?' 완료 취소':' 완료'));
    check.addEventListener('click',()=>window.desktopWidget.action({type:'toggle',id:event.id,date:chosenDate()}));
    item.append(marker, copy,check);
    list.append(item);
  }
  list.scrollTop=previousScroll;
}

function render() {
  if (!payload) return;
  const { theme, date, layout } = payload;
  const today = localDateKey(new Date(date));
  root.dataset.theme = theme;
  root.dataset.palette=payload.palette||theme;
  root.style.setProperty('--accent',payload.accentText || '');
  switcher.textContent=layout==='calendar'?'목록':'달력';
  switcher.title=switcher.textContent+' 보기로 전환';
  root.dataset.layout = layout;
  document.querySelector('#title').textContent = window.desktopWidget.development ? 'Moment Dev' : '모먼트';
  dateLabel.textContent = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date(date));
  calendar.hidden = layout !== 'calendar';
  if (layout !== 'calendar' || !payload.calendar) {
    listTitle.textContent = '오늘의 일정';
    renderEvents(payload.events, true);
    return;
  }
  const model = payload.calendar;
  const currentMonthKey = `${model.year}-${String(model.month).padStart(2, '0')}`;
  if (!selectedDate || !model.days.some((day) => day.date === selectedDate)) selectedDate = today.startsWith(currentMonthKey) ? today : `${currentMonthKey}-01`;
  document.querySelector('#month').textContent = `${model.year}년 ${model.month}월`;
  days.replaceChildren();
  for (const [index, day] of model.days.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.focus=day.date;
    button.title=day.date+' · '+day.events.length+'개';
    button.className = `month-cell${day.currentMonth ? '' : ' outside'}${day.date === selectedDate ? ' selected' : ''}`;
    button.style.gridColumn = String(index % 7 + 1);
    button.style.gridRow = String(Math.floor(index / 7) + 1);
    button.setAttribute('aria-label', `${day.date} 일정 ${day.events.length}개`);
    button.setAttribute('aria-pressed', String(day.date === selectedDate));
    const dateNumber = document.createElement('span');
    dateNumber.className = `month-date${day.date === today ? ' today' : ''}`;
    dateNumber.textContent = String(day.day);
    button.append(dateNumber);
    if(day.events.length)button.style.setProperty('--dot',day.events[0].color);
    const weekBars = model.weeks[Math.floor(index / 7)];
    const visibleBars = weekBars.filter((bar) => bar.lane < 2);
    const lanes = visibleBars.reduce((max, bar) => Math.max(max, bar.lane + 1), 0);
    const entries = document.createElement('span');
    entries.className = 'month-entries';
    entries.style.paddingTop = `${lanes * 17}px`;
    const timed = day.events.filter((event) => !event.allDay);
    if (timed.length) {
      const item = document.createElement('span');
      item.className = `month-entry${timed[0].done ? ' done' : ''}`;
      item.style.setProperty('--event-color', timed[0].color);
      item.textContent=timed[0].title;
      item.title=timeLabel(timed[0])+' · '+timed[0].title;
      entries.append(item);
    }
    const visibleAllDay = visibleBars.filter((bar) => bar.start <= index % 7 && bar.end >= index % 7).length;
    const remaining = day.events.length - visibleAllDay - Math.min(timed.length, 1);
    if (remaining > 0) { const more = document.createElement('span'); more.className = 'month-more'; more.textContent = `+${remaining}`; entries.append(more); }
    button.append(entries);
    button.addEventListener('click', () => { selectedDate = day.date; list.scrollTop=0; redraw(); });
    days.append(button);
  }
  for (const [week, bars] of model.weeks.entries()) {
    const layer = document.createElement('div');
    layer.className = 'month-bars';
    layer.style.gridRow = String(week + 1);
    for (const bar of bars.filter((item) => item.lane < 2)) {
      const item = document.createElement('span');
      item.className = `month-bar${bar.event.done ? ' done' : ''}`;
      item.style.gridColumn = `${bar.start + 1} / ${bar.end + 2}`;
      item.style.gridRow = String(bar.lane + 1);
      item.style.setProperty('--event-color', bar.event.color);
      item.textContent = bar.event.title;
      item.title = bar.event.title;
      layer.append(item);
    }
    days.append(layer);
  }
  const chosen = model.days.find((day) => day.date === selectedDate);
  listTitle.textContent = selectedDate === today ? '오늘의 일정' : `${Number(selectedDate.slice(5, 7))}월 ${Number(selectedDate.slice(8, 10))}일 일정`;
  renderEvents(chosen?.events || [], selectedDate === today);
}

function chosenDate(){
  return payload?.layout==='calendar'&&selectedDate?selectedDate:localDateKey(new Date(payload?.date||Date.now()));
}
document.querySelector('#quick')?.addEventListener('submit',e=>{
  e.preventDefault();
  const input=document.querySelector('#task');
  if(!input.value.trim())return;
  window.desktopWidget.action({type:'add',title:input.value.trim(),date:chosenDate()});
  input.value='';
});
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
document.querySelector('#today').addEventListener('click',()=>{
  selectedDate=null;list.scrollTop=0;window.desktopWidget.changeMonth(0);
});
window.desktopWidget.onUpdate(next=>{
  if(payload && (payload.layout!==next.layout || selectedDate===localDateKey(new Date(payload.date)) &&
    localDateKey(new Date(next.date))!==selectedDate)) selectedDate=null;
  payload=next;
  redraw();
});
document.querySelector('#open').addEventListener('click', () => window.desktopWidget.action({type:'date',date:chosenDate()}));
document.querySelector('#hide').addEventListener('click', () => window.desktopWidget.hide());
document.querySelector('#previous-month').addEventListener('click', () => { selectedDate = null; list.scrollTop=0; window.desktopWidget.changeMonth(-1); });
document.querySelector('#next-month').addEventListener('click', () => { selectedDate = null; list.scrollTop=0; window.desktopWidget.changeMonth(1); });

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
  pinned = state.pinned;
  folded = state.collapsed;
  pin.setAttribute('aria-pressed', String(pinned));
  pin.title = pinned ? '항상 위 고정 해제' : '항상 위 고정';
  root.dataset.folded = String(folded);
  document.querySelector('#fold-label').textContent = folded ? '펼치기' : '접기';
  fold.title = folded ? '위젯 펼치기' : '위젯 접기';
  fold.setAttribute('aria-label', fold.title);
  fold.setAttribute('aria-expanded', String(!folded));
  if (document.activeElement !== opacity) {
    opacity.value = String(state.opacity);
    percent.textContent = state.opacity + '%';
  }
});
