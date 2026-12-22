const { t, getLanguage, setLanguage } = require('./language.js');
const { app, powerMonitor, BrowserWindow, Tray, Menu, globalShortcut, protocol, ipcMain, screen, dialog, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { snoozePlan } = require('./reminder-timing.js');
const {downloadAttachment}=require('./download.cjs');
const {library}=require('./library.cjs');
protocol?.registerSchemesAsPrivileged([{scheme:'moment-media',privileges:{
  standard:true,secure:true,stream:true,supportFetchAPI:true
}}]);

function isWindowFrame(event, window) {
  const contents = window?.webContents;
  return Boolean(contents && event.sender === contents && event.senderFrame === contents.mainFrame);
}

function filterEvents(events) {
  return events.filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string'
    && (!item.date || typeof item.date === 'string'));
}

const { runtimeProfile, loginStartup } = require('./profile.cjs');
const profile = runtimeProfile(app.getPath('appData'), app.isPackaged, process.argv);
const additionalArguments = [
  '--moment-version=' + require('../../package.json').version,
  ...(profile.dev ? ['--moment-dev'] : []),
];
// Resolve all persistent paths before creating a session or taking the profile lock.
app.setPath('userData', profile.directory);
app.setPath('sessionData', profile.directory);
app.setName(profile.name);
if (process.platform === 'win32') app.setAppUserModelId(profile.appId);

let mainWindow = null;
let tray = null;
let isQuitting = false;
let reminderWindow = null;
let reminderWindowReady = false;
let soundEnabled = true;
let reminderVolume = 70;
let accentText = null;
let pendingChime = false;
let previewTimer;
let scheduler = null;
let currentTheme = 'dark';
let reminderPalette = 'dark';
const REMINDER_HEIGHT = 172;
let reminderPosition = profile.dev ? 'left' : 'right';
let currentSnoozeMinutes = 5;
let widgetWindow = null;
let widgetReady = false;
let widgetTimer = null;
let widgetVisible = false;
let widgetSourceEvents = [];
let widgetCategories = [];
let widgetFavorites = [];
let buildWidgetEvents = null;
let buildWidgetCalendar = null;
const palettes=['dark','light','ocean','forest','sand'];
let widgetPalette='dark';
let widgetLayout = 'list';
let widgetMonthOffset = 0;
const activeReminders = new Map();
const snoozedReminders = new Map();
const reminderHistory = path.join(app.getPath('userData'), 'reminder-history.json');
const appIcon = path.join(__dirname, '../../public', process.platform === 'win32' ? 'moment.ico' : 'moment.png');
const media=library(path.join(app.getPath('userData'),'attachments'));
let selectedBackup=null;
const hasSingleInstanceLock = app.requestSingleInstanceLock();

// Raise the pair back-to-front without transferring keyboard focus.
function raiseVisibleWidget() {
  if (!widgetVisible || !widgetReady || !widgetWindow || widgetWindow.isDestroyed()) return;
  if (!widgetWindow.isVisible() || widgetWindow.isMinimized()) return;
  widgetWindow.moveTop();
  if (!widgetWindow.isAlwaysOnTop() && mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()) {
    mainWindow.moveTop();
  }
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function refreshWidget() {
  if (!widgetWindow || widgetWindow.isDestroyed() || !widgetReady || !buildWidgetEvents) return;
  const now = new Date();
  widgetWindow.webContents.send('widget:display', { favorites:widgetFavorites.map(({id,name,color,icon,type,customIcon})=>({id,name,color,icon,type,customIcon})), language:getLanguage(), events: buildWidgetEvents(widgetSourceEvents, widgetCategories, now), calendar: widgetLayout === 'calendar' ? buildWidgetCalendar(widgetSourceEvents, widgetCategories, now, widgetMonthOffset) : null, layout: widgetLayout, palette:widgetPalette, accentText, theme: currentTheme, date: now.toISOString() });
}

const { widgetPreferences, HEADER, minimumSize } = require('./widget-window.cjs');
const widgetPrefs = widgetPreferences(profile.directory, screen, profile.dev);
let focusRequested = false;

function requestWidget() {
  focusRequested = true;
  if (widgetVisible) showWidget();
  else mainWindow?.webContents.send('widget:visibility', true);
}

function dismissWidget() {
  focusRequested = false;
  hideWidget();
  mainWindow?.webContents.send('widget:visibility', false);
}

function presentWidget(win) {
  if (!widgetVisible) return;
  if (focusRequested) {
    focusRequested = false;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  } else if (!win.isVisible() && !win.isMinimized()) {
    win.showInactive();
    raiseVisibleWidget();
  }
}

function showWidget() {
  if (!widgetWindow || widgetWindow.isDestroyed()) {
    const bounds = widgetPrefs.fit(widgetLayout);
    const { pinned, collapsed, opacity } = widgetPrefs.controls();
    widgetReady = false;
    widgetWindow = new BrowserWindow({
      ...bounds, ...minimumSize(widgetLayout,bounds),
      ...(collapsed ? { maxHeight: HEADER } : {}),
      alwaysOnTop: pinned, opacity: opacity / 100, icon: appIcon, maximizable: false,
      show: false, frame: false, transparent: true, skipTaskbar: true, focusable: true, resizable: true,
      webPreferences: { additionalArguments, preload: path.join(__dirname, 'widget-preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    const currentWindow = widgetWindow;
    currentWindow.on('move', () => widgetPrefs.remember(currentWindow));
    currentWindow.on('resize', () => widgetPrefs.remember(currentWindow));
    currentWindow.on('close', event => {
      if (isQuitting) return;
      event.preventDefault();
      dismissWidget();
    });
    currentWindow.webContents.once('did-finish-load', () => {
      if (widgetWindow !== currentWindow) return;
      widgetReady = true;
      currentWindow.webContents.send('widget:controls', widgetPrefs.controls());
      refreshWidget();
      presentWidget(currentWindow);
    });
    currentWindow.on('closed', () => { if (widgetWindow === currentWindow) { widgetWindow = null; widgetReady = false; } });
    currentWindow.loadFile(path.join(__dirname, 'widget.html'));
  } else if (widgetReady) {
    refreshWidget();
    presentWidget(widgetWindow);
  }
  if (!widgetTimer) widgetTimer = setInterval(refreshWidget, 60000);
}

function hideWidget() {
  widgetVisible = false;
  if (widgetTimer) { clearInterval(widgetTimer); widgetTimer = null; }
  if (widgetWindow && !widgetWindow.isDestroyed()) widgetWindow.hide();
}

function quickEntry() {
  showMainWindow();
  mainWindow?.webContents.send('moment:action',{type:'quick'});
}
function updateTrayMenu() {
    tray.setToolTip(profile.dev ? profile.name : t("Moment"));
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: getLanguage()==='ko' ? profile.name+' 열기' : getLanguage()==='en' ? 'Open Moment' : 'モーメントを開く', click: showMainWindow },
      { label: t("빠른 추가"), click: quickEntry },
      { label: t("위젯 열기"), click: requestWidget },
      { type: 'separator' },
      { label: t("종료"), click: () => { isQuitting = true; app.quit(); } },
    ]));
  }

function createTray() {
  try {
    tray = new Tray(appIcon);
    updateTrayMenu();
    tray.on('click', showMainWindow);
    tray.on('double-click', showMainWindow);
  } catch (error) {
    tray = null;
    console.error('알림 영역 아이콘을 만들지 못했습니다:', error);
  }
}

if (!hasSingleInstanceLock) app.quit();
else app.on('second-instance', showMainWindow);

function refreshReminderWindow() {
  if (!reminderWindow || reminderWindow.isDestroyed()) return;
  if (!activeReminders.size) {
    pendingChime = false;
    reminderWindow.hide();
    return;
  }
  const { x, y, width, height } = screen.getPrimaryDisplay().workArea;
  const windowWidth = Math.min(440, width - 24);
  const windowHeight = Math.min(height - 24, activeReminders.size * REMINDER_HEIGHT);
  const offset = reminderPosition === 'center' ? Math.round((width - windowWidth) / 2)
    : reminderPosition === 'left' ? 12 : width - windowWidth - 12;
  reminderWindow.setBounds({ x: x + offset, y: y + 12, width: windowWidth, height: windowHeight });
  if (reminderWindowReady) {
    const cards = [...activeReminders.values()].reverse();
    reminderWindow.webContents.send('reminders:display', cards.map(({ key, title, time, endTime, start, end, kind }) => ({ key, title, time, endTime, start, end, kind, snoozeMinutes: currentSnoozeMinutes, volume:reminderVolume, chime: pendingChime && soundEnabled && reminderVolume > 0 })));
    pendingChime = false;
    if (!reminderWindow.isVisible()) {
      const popup = reminderWindow;
      popup.showInactive();
      popup.setAlwaysOnTop(true, 'floating');
      popup.moveTop();
      // Some Windows desktops drop the topmost flag after the first paint.
      // Only raise normally if the popup was actually pushed behind other apps.
      setTimeout(() => {
        if (!popup.isDestroyed() && popup.isVisible() && !popup.isAlwaysOnTop()) popup.show();
      }, 500);
    }
  }
}

function dismissReminder(key) {
  const reminder = activeReminders.get(key);
  if (!reminder) return;
  activeReminders.delete(key);
  refreshReminderWindow();
}

function scheduleSnooze(reminder, resumeAt) {
  const { key } = reminder;
  const plan = resumeAt ? {delay:Math.max(0,resumeAt-Date.now())} : snoozePlan(reminder.start, reminder.end, Date.now(), currentSnoozeMinutes);
  if (!plan) return false;
  const timer = setTimeout(() => {
    snoozedReminders.delete(key);
    if (reminder.kind === 'upcoming' && Date.now() >= reminder.start) {
      scheduler.check();
      return;
    }
    pendingChime = true;
    activeReminders.set(key, reminder);
    ensureReminderWindow();
    refreshReminderWindow();
  }, plan.delay);
  snoozedReminders.set(key, { timer, reminder, resumeAt:Date.now()+plan.delay });
  return true;
}

function snoozeReminder(key) {
  const reminder = activeReminders.get(key);
  if (!reminder || !scheduleSnooze(reminder)) return;
  activeReminders.delete(key);
  refreshReminderWindow();
}

function endTimestamp(start, endTime, endDate) {
  if (endDate && Number.isFinite(Date.parse(endDate+'T'+endTime))) return Date.parse(endDate+'T'+endTime);
  if (!/^\d{2}:\d{2}$/.test(endTime || '')) return null;
  const end = new Date(start);
  const [hours, minutes] = endTime.split(':').map(Number);
  end.setHours(hours, minutes, 0, 0);
  return end.getTime() > start ? end.getTime() : null;
}

function ensureReminderWindow() {
  if (reminderWindow && !reminderWindow.isDestroyed()) return;
  reminderWindowReady = false;
  reminderWindow = new BrowserWindow({
    width: 440,
    height: REMINDER_HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    alwaysOnTop: true,
    // showInactive keeps the initial focus in the user's app. The popup must
    // still be focusable for Windows to deliver pointer input to its buttons.
    focusable: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    fullscreenable: false,
    webPreferences: { additionalArguments,
      preload: path.join(__dirname, 'reminder-preload.cjs'),
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  reminderWindow.setIgnoreMouseEvents(false);
  reminderWindow.webContents.once('did-finish-load', () => {
    reminderWindowReady = true;
    reminderWindow.webContents.send('reminders:language',getLanguage());
    reminderWindow.webContents.send('reminders:theme', currentTheme, accentText, reminderPalette);
    refreshReminderWindow();
  });
  reminderWindow.on('closed', () => { reminderWindow = null; reminderWindowReady = false; });
  reminderWindow.loadFile(path.join(__dirname, 'reminder.html'));
}

function showReminders(reminders) {
  for (const { key, event, start, kind, baseKey } of reminders) {
    if (kind === 'started') {
      activeReminders.delete(baseKey);
      const snoozed = snoozedReminders.get(baseKey);
      if (snoozed) { clearTimeout(snoozed.timer); snoozedReminders.delete(baseKey); }
    }
    if (activeReminders.has(key) || snoozedReminders.has(key)) continue;
    pendingChime = true;
    activeReminders.set(key, { key, lead: event.lead ?? 10, baseKey, eventId: event.id, date: event.date, title: event.title, time: event.start, endTime: event.end, start, end: endTimestamp(start, event.end, event.endDate), kind });
  }
  if (activeReminders.size) {
    ensureReminderWindow();
    refreshReminderWindow();
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1300, minWidth: 760, minHeight: 610,
    height: 1000,
    title: profile.name,
    icon: appIcon,
    webPreferences: { additionalArguments,
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow = window;
  window.on('focus', raiseVisibleWidget);
  if (profile.dev) window.on('page-title-updated', event => event.preventDefault());
  window.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const target = new URL(url);
      if (['http:', 'https:'].includes(target.protocol) && !target.username && !target.password) {
        void shell.openExternal(target.href).catch(() => {});
      }
    } catch { /* Ignore malformed URLs. */ }
    return { action: 'deny' };
  });
  window.on('close', (event) => {
    if (!isQuitting && tray && !tray.isDestroyed()) {
      event.preventDefault();
      window.hide();
    }
  });
  window.on('session-end', () => { isQuitting = true; });
  window.on('closed', () => {
    mainWindow = null;
    if (process.platform !== 'darwin') app.quit();
  });

  if (profile.useServer) {
    window.loadURL('http://127.0.0.1:5173');
  } else {
    window.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

if (hasSingleInstanceLock) app.whenReady().then(async () => {
  // Remove the default application menu completely so Alt cannot reveal it.
  Menu.setApplicationMenu(null);
  const { createReminderScheduler } = await import('../renderer/features/notifications/reminderScheduler.mjs');
  const { expandEvents } = await import('../renderer/features/events/recurrence.mjs');
  ({ widgetEvents: buildWidgetEvents, widgetCalendar: buildWidgetCalendar } = await import('./widget-data.mjs'));
  scheduler = createReminderScheduler({
    onDue: showReminders,
    readSeen: () => {
      try { return JSON.parse(fs.readFileSync(reminderHistory, 'utf8')); } catch { return {}; }
    },
    writeSeen: (seen) => {
      fs.mkdirSync(path.dirname(reminderHistory), { recursive: true });
      fs.writeFileSync(reminderHistory, JSON.stringify(seen), 'utf8');
    },
  });
  powerMonitor?.on('resume', scheduler.check);
  const isMainFrame = (event) => isWindowFrame(event, mainWindow);
  function syncWidgetPreferences() {
    const {opacity,favorites,monthDots}=widgetPrefs.controls();
    mainWindow?.webContents.send('widget:preferences',{opacity,favorites,monthDots});
  }
  ipcMain.on('widget:preference',(event,key,value)=>{
    if (!isMainFrame(event) || !['opacity','favorites','monthDots'].includes(key)) return;
    widgetPrefs.control(widgetWindow,widgetLayout,key,value);
    syncWidgetPreferences();
  });
  ipcMain.handle('widget:favorite',async (event,id)=>{
    if (!isWindowFrame(event,widgetWindow) || !widgetPrefs.controls().favorites) return false;
    const item=widgetFavorites.find(i=>i.id===id);
    return item ? shortcuts.launch(shell,item.type,item.target) : false;
  });
  ipcMain.on('widget:sync', (event, enabled, events, categories, layout, palette, favorites) => {
    if (!isMainFrame(event) || typeof enabled !== 'boolean' || !Array.isArray(events) || !Array.isArray(categories) || !['list', 'calendar'].includes(layout)) return;
    widgetFavorites=Array.isArray(favorites) ? favorites.filter(i=>i?.favorite===true) : [];
    syncWidgetPreferences();
    widgetSourceEvents = filterEvents(events);
    widgetCategories = categories;
    widgetPalette=palettes.includes(palette)?palette:currentTheme;
    if (widgetLayout !== layout) {
      widgetMonthOffset = 0;
      if (widgetWindow && !widgetWindow.isDestroyed()) {
        widgetPrefs.remember(widgetWindow);
        widgetPrefs.resize(widgetWindow,layout);
      }
    }
    widgetLayout = layout;
    widgetVisible = enabled;
    if (enabled) showWidget(); else hideWidget();
  });
  ipcMain.on('widget:show', event => {
    if (isMainFrame(event)) requestWidget();
  });
  ipcMain.on('widget:control', (event, key, value) => {
    if (!isWindowFrame(event,widgetWindow) || !['opacity','pinned','collapsed'].includes(key)) return;
    widgetPrefs.control(widgetWindow, widgetLayout, key, value);
    if (key==='opacity') syncWidgetPreferences();
  });
  function refitWidget() {
    if (widgetWindow && !widgetWindow.isDestroyed()) widgetPrefs.resize(widgetWindow, widgetLayout);
  }
  screen.on?.('display-removed', refitWidget);
  screen.on?.('display-metrics-changed', refitWidget);
  ipcMain.on('widget:month', (event, step) => {
    if (!isWindowFrame(event, widgetWindow) || ![-1, 0, 1].includes(step)) return;
    widgetMonthOffset = step===0 ? 0 : Math.max(-120, Math.min(120, widgetMonthOffset + step));
    refreshWidget();
  });
  ipcMain.on('widget:open', (event) => {
    if (isWindowFrame(event, widgetWindow)) showMainWindow();
  });
  ipcMain.on('widget:hide', (event) => {
    if (!isWindowFrame(event, widgetWindow)) return;
    dismissWidget();
  });
  const syncOutlook = require('./records.cjs').registerRecords({ ipcMain, app, isMainFrame });
  protocol?.handle('moment-media',media.serve);
  const handle=(name,fn)=>ipcMain.handle(name,(event,...args)=>{
    if(!isMainFrame(event))throw new Error('Invalid sender');
    return fn(...args);
  });
  const startup = loginStartup(app,profile);
  handle('startup:read', startup.read);
  handle('startup:write', startup.write);
  handle('outlook:sync', syncOutlook);
  ipcMain.on('reminders:position', (event, position) => {
    if (!isMainFrame(event) || !['left', 'center', 'right'].includes(position)) return;
    reminderPosition = position;
    if (activeReminders.size) refreshReminderWindow();
  });
  ipcMain.on('reminders:sound', (event, enabled, volume) => {
    if (!isMainFrame(event) || typeof enabled !== 'boolean') return;
    soundEnabled = enabled;
    if (Number.isInteger(volume) && volume >= 0 && volume <= 100) reminderVolume = volume;
  });
  handle('reminders:preview', () => {
    const key = 'preview';
    clearTimeout(previewTimer);
    activeReminders.delete(key);
    activeReminders.set(key, {key, kind:'preview', title:t("테스트 알림"), start:Date.now()});
    pendingChime = true;
    ensureReminderWindow();
    refreshReminderWindow();
    previewTimer = setTimeout(() => dismissReminder(key), 8000);
  });
  const shortcuts=require('./shortcuts.cjs');
  handle('shortcut:pick',async type=>{
    if (!['file','folder'].includes(type)) return null;
    const result=await dialog.showOpenDialog(mainWindow,{properties:[type==='file'?'openFile':'openDirectory']});
    return result.canceled ? null : result.filePaths[0];
  });
  handle('shortcut:inspect',shortcuts.inspect);
  handle('shortcut:open',(type,target,reveal)=>shortcuts.launch(shell,type,target,reveal));
  handle('media:start',media.start);
  handle('media:append',media.append);
  handle('media:finish',media.finish);
  handle('media:save',(url,name)=>downloadAttachment(
    path.join(app.getPath('userData'),'attachments'),url,name,
    options=>dialog.showSaveDialog(mainWindow,options)
  ));
  handle('backup:export',async content=>{
    const backup=JSON.parse(content);
    const result=await dialog.showSaveDialog(mainWindow,{
      title:t("전체 백업 저장"),defaultPath:'Moment-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.moment',
      filters:[{name:t("Moment 전체 백업"),extensions:['moment']}]
    });
    if(result.canceled||!result.filePath)return false;
    if(selectedBackup && path.resolve(result.filePath).toLowerCase()===selectedBackup.file.toLowerCase())
      throw new Error(t("불러오는 파일과 다른 이름으로 저장하세요."));
    const count=await media.save(result.filePath,backup,require('./outlook.cjs').localReminders({
      seen:scheduler.snapshot(),active:[...activeReminders.values()].filter(r=>r.kind!=='preview'),
      snoozed:[...snoozedReminders.values()].map(({reminder,resumeAt})=>({reminder,resumeAt}))
    }));
    return {count};
  });
  handle('backup:choose',async ()=>{
    selectedBackup=null;
    const result=await dialog.showOpenDialog(mainWindow,{title:t("전체 백업 불러오기"),properties:['openFile'],
      filters:[{name:t("Moment 전체 백업"),extensions:['moment']}]});
    const file=result.filePaths[0];
    if(result.canceled||!file)return null;
    const {text,files,state}=await media.inspect(file);
    selectedBackup={file,files,state:require('./outlook.cjs').localReminders(state)};
    return {text,count:files.length};
  });
  handle('backup:stage',async ()=>{
    if(!selectedBackup) throw new Error(t("선택한 백업이 없습니다."));
    const {file,files}=selectedBackup;
    await media.restore(file,files);
  });
  handle('backup:cancel',()=>{selectedBackup=null});
  handle('backup:reset-reminders',()=>{
    const {seen,active,snoozed}=selectedBackup?.state||{};
    selectedBackup=null;
    scheduler.reset(seen);
    for(const {timer} of snoozedReminders.values())clearTimeout(timer);
    snoozedReminders.clear();
    activeReminders.clear();
    const valid=r=>r && typeof r.key==='string' && typeof r.title==='string' && Number.isFinite(r.start)
      && typeof r.date==='string' && (r.end||r.start+60000)>Date.now();
    if(Array.isArray(active))for(const r of active)if(valid(r))activeReminders.set(r.key,r);
    if(Array.isArray(snoozed))for(const item of snoozed){
      if(valid(item?.reminder)&&Number.isFinite(item.resumeAt))scheduleSnooze(item.reminder,item.resumeAt);
    }
    if(activeReminders.size)ensureReminderWindow();
    refreshReminderWindow();
  });
  ipcMain.on('reminders:sync', (event, events, previousSeen) => {
    if (!isMainFrame(event) || !Array.isArray(events)) return;
    const validEvents = filterEvents(events);
    const tracked = [
      ...activeReminders.values(),
      ...[...snoozedReminders.values()].map(item => item.reminder),
    ].filter(reminder => reminder.kind !== 'preview');
    if (tracked.length) {
      const occurrences = expandEvents(validEvents, [...new Set(tracked.map((item) => item.date))]);
      for (const reminder of tracked) {
        const current = occurrences.find((item) => item.id === reminder.eventId && item.date === reminder.date && item.start === reminder.time && item.lead!==-1 && (reminder.kind==='started'||(reminder.lead==null||reminder.lead===(item.lead??10)) && (item.lead??10)>0 && reminder.start-Date.now()<=(item.lead??10)*60000) && !item.done && !item.allDay);
        if (!current) {
          activeReminders.delete(reminder.key);
          const snoozed = snoozedReminders.get(reminder.key);
          if (snoozed) { clearTimeout(snoozed.timer); snoozedReminders.delete(reminder.key); }
        } else {
          reminder.title = current.title;
          const previousEnd = reminder.end;
          reminder.endTime = current.end;
          reminder.end = endTimestamp(reminder.start, current.end, current.endDate);
          const snoozed = snoozedReminders.get(reminder.key);
          if (snoozed && reminder.end !== previousEnd) {
            clearTimeout(snoozed.timer);
            snoozedReminders.delete(reminder.key);
            scheduleSnooze(reminder);
          }
        }
      }
      refreshReminderWindow();
    }
    if (!validEvents.some(e=>e.outlook)) {
      const seen = scheduler.snapshot();
      if (Object.keys(seen).some(key=>key.startsWith('["outlook-'))) scheduler.reset(require('./outlook.cjs').localReminders({seen}).seen);
    }
    scheduler.sync(validEvents, previousSeen);
  });
  ipcMain.on('language:sync',(event,code)=>{
    if (!isMainFrame(event) || !['ko','en','ja'].includes(code) || getLanguage()===code) return;
    setLanguage(code);
    if (tray && !tray.isDestroyed()) updateTrayMenu();
    if (reminderWindowReady && reminderWindow && !reminderWindow.isDestroyed()) {
      reminderWindow.webContents.send('reminders:language',code);
    }
    refreshWidget();
  });
  ipcMain.on('theme:sync', (event, theme, accent, palette, fill) => {
    if (!isMainFrame(event) || !['dark', 'light'].includes(theme)) return;
    currentTheme = theme;
    reminderPalette = palettes.includes(palette) ? palette : theme;
    widgetPalette=reminderPalette;
    updateEditorTheme({theme:reminderPalette,accent:typeof fill==='string' && /^#[a-f0-9]{6}$/i.test(fill)?fill:null});
    accentText = typeof accent === 'string' && /^#[a-f0-9]{6}$/i.test(accent) ? accent : null;
    if (reminderWindowReady && reminderWindow && !reminderWindow.isDestroyed()) reminderWindow.webContents.send('reminders:theme', theme, accentText, reminderPalette);
    refreshWidget();
  });
  ipcMain.on('snooze:sync', (event, minutes) => {
    if (!isMainFrame(event) || !Number.isInteger(minutes) || minutes < 1 || minutes > 60) return;
    currentSnoozeMinutes = minutes;
    if (activeReminders.size) refreshReminderWindow();
  });
  ipcMain.on('reminders:dismiss', (event, key) => {
    if (event.sender === reminderWindow?.webContents && typeof key === 'string') dismissReminder(key);
  });
  ipcMain.on('reminders:snooze', (event, key) => {
    if (event.sender === reminderWindow?.webContents && typeof key === 'string') snoozeReminder(key);
  });
  const updateEditorTheme=require('./widget-editor.cjs').registerWidgetEditor({BrowserWindow,ipcMain,screen,Menu,dialog,isWindowFrame,
    main:()=>mainWindow,widget:()=>widgetWindow,useServer:profile.useServer,showMainWindow});
  ipcMain.on('widget:action',(event,action)=>{
    if(!isWindowFrame(event,widgetWindow)||!action||!/^\d{4}-\d{2}-\d{2}$/.test(action.date)) return;
    const {type,date,id}=action;
    if(type==='favorite-context'||type==='favorite-move'){
      if (!widgetPrefs.controls().favorites || !widgetFavorites.some(link=>link.id===id)) return;
      if (type==='favorite-move') {
        const {targetId,after}=action;
        if (id===targetId || typeof after!=='boolean' || !widgetFavorites.some(link=>link.id===targetId)) return;
        mainWindow?.webContents.send('moment:action',{type,id,targetId,after});
        return;
      }
    }else if(type==='date'||(type==='detail'&&typeof id==='string'))showMainWindow();
    else if(type==='layout'){
      mainWindow?.webContents.send('moment:action',{type,layout:widgetLayout==='list'?'calendar':'list'});
      return;
    }
    else if(type!=='add-favorite' && type!=='create' && (!['toggle','context'].includes(type)||typeof id!=='string'))return;
    mainWindow?.webContents.send('moment:action',{type,date,id});
  });
  createTray();
  createWindow();
  if(globalShortcut && !globalShortcut.register(profile.shortcut, quickEntry)) console.warn(profile.shortcut + ' 단축키가 사용 중입니다.');
  if (globalShortcut && !globalShortcut.register(profile.widgetShortcut, () => {
    if (widgetVisible && widgetWindow?.isVisible() && !widgetWindow.isMinimized()) dismissWidget();
    else requestWidget();
  })) console.warn(profile.widgetShortcut + ' 단축키가 사용 중입니다.');
  app.on('activate', () => {
    if (!mainWindow) createWindow();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  widgetPrefs.flush();
  globalShortcut?.unregister(profile.widgetShortcut);
  globalShortcut?.unregister(profile.shortcut);
  clearTimeout(previewTimer);
  if (scheduler) powerMonitor?.off('resume', scheduler.check);
  scheduler?.stop();
  if (widgetTimer) { clearInterval(widgetTimer); widgetTimer = null; }
  for (const { timer } of snoozedReminders.values()) clearTimeout(timer);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
