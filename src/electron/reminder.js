const container = document.getElementById('reminders');
window.reminderOverlay.onTheme((theme, accent) => {
  const root = document.documentElement;
  root.dataset.theme = theme === 'light' ? 'light' : 'dark';
  root.style.setProperty('--accent', accent || '');
  root.style.setProperty('--button', accent ? 'color-mix(in srgb, var(--accent) 12%, var(--panel))' : '');
});

let audio;
async function playChime(volume = 70) {
  if (!volume) return;
  audio ??= new AudioContext();
  await audio.resume();
  const now = audio.currentTime;
  for (const [offset, frequency] of [[0,659.25],[0.22,987.77]]) {
    const note = audio.createOscillator();
    const gain = audio.createGain();
    const at = now + offset;
    note.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.19 * volume / 70, at + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.85);
    note.connect(gain).connect(audio.destination);
    note.start(at);
    note.stop(at + 0.86);
  }
}

function formatTime(time) {
  let date;
  if (typeof time === 'number') date = new Date(time);
  else {
    const [hour, minute] = time.split(':').map(Number);
    date = new Date(2000, 0, 1, hour, minute);
  }
  return new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
}

function formatRemaining(start, now = Date.now(), end = null) {
  const remaining = start - now;
  if (remaining > 0) return `시작까지 ${Math.ceil(remaining / 60000)}분 남음`;
  return Number.isFinite(end) && now >= end ? '일정이 종료됐어요' : '일정이 시작됐어요';
}

function formatRange(start, end) {
  return end ? `${formatTime(start)} ~ ${formatTime(end)}` : `${formatTime(start)} 시작`;
}

function updateCountdowns() {
  for (const element of container.querySelectorAll('.reminder-remaining')) {
    const end = element.dataset.end ? Number(element.dataset.end) : null;
    element.textContent = formatRemaining(Number(element.dataset.start), Date.now(), end);
  }
  for (const button of container.querySelectorAll('.reminder-snooze')) {
    const end = button.dataset.end ? Number(button.dataset.end) : null;
    const plan = globalThis.reminderTiming.snoozePlan(Number(button.dataset.start), end, Date.now(), Number(button.dataset.snoozeMinutes));
    button.disabled = !plan;
    const label = plan ? plan.label : '다시 알림 불가';
    if (button.textContent !== label) button.textContent = label;
  }
}

window.reminderOverlay.onUpdate((reminders) => {
  container.replaceChildren();
  if (reminders.some(r => r.chime)) {
    container.scrollTop = 0;
    playChime(reminders[0].volume).catch(error => console.error('알림 소리 재생 실패',error));
  }
  for (const reminder of reminders) {
    const card = document.createElement('section');
    card.className = 'reminder';
    card.dataset.kind = reminder.kind;
    const preview = reminder.kind === 'preview';
    const header = document.createElement('div');
    header.className = 'reminder-header';
    const label = document.createElement('span');
    const name = window.reminderOverlay.development ? 'Moment Dev' : '모먼트';
    label.textContent = name + ' · ' + (preview ? '미리보기' : reminder.kind === 'started' ? '일정 시작' : '사전 알림');
    header.append(label);
    card.setAttribute('role', 'status');

    const content = document.createElement('div');
    content.className = 'reminder-content';
    const title = document.createElement('strong');
    title.textContent = reminder.title;
    title.title = reminder.title;
    const detail = document.createElement('div');
    detail.className = 'reminder-detail';
    const remaining = document.createElement('span');
    remaining.className = 'reminder-remaining';
    remaining.dataset.start = String(reminder.start);
    remaining.dataset.end = reminder.end == null ? '' : String(reminder.end);
    remaining.setAttribute('aria-live', 'off');
    const time = document.createElement('span');
    time.className = 'reminder-time';
    time.textContent = formatRange(reminder.start, reminder.end ?? reminder.endTime);
    header.append(time);
    if (preview) detail.textContent = reminder.chime ? '알림음과 팝업을 확인하세요.' : '소리가 꺼져 있어 팝업만 표시됩니다.';
    else detail.append(remaining);
    content.append(header, title, detail);

    const actions = document.createElement('div');
    actions.className = 'reminder-actions';
    const snooze = document.createElement('button');
    snooze.type = 'button';
    snooze.className = 'reminder-snooze';
    snooze.dataset.start = String(reminder.start);
    snooze.dataset.end = reminder.end == null ? '' : String(reminder.end);
    snooze.dataset.snoozeMinutes = String(reminder.snoozeMinutes);
    snooze.addEventListener('click', () => window.reminderOverlay.snooze(reminder.key));
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'reminder-close';
    close.textContent = '닫기';
    close.addEventListener('click', () => window.reminderOverlay.dismiss(reminder.key));
    if (!preview) actions.append(snooze);
    actions.append(close);
    card.append(content, actions);
    container.append(card);
  }
  updateCountdowns();
});
setInterval(updateCountdowns, 1000);
