const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const Module = require('node:module');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('desktop reminders stay visible until dismissed or snoozed for five minutes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'moment-alert-test-'));
  const app = new EventEmitter();
  app.isPackaged = true;
  const ipcMain = new EventEmitter();
  const handlers = new Map();
  ipcMain.handle = (name, handler) => handlers.set(name,handler);
  let shortcut;
  let toggleWidget;
  const globalShortcut = {
    register(key, fn) {
      if (key === 'Control+Alt+W') toggleWidget = fn;
      else { assert.equal(key, 'Control+Alt+M'); shortcut = fn; }
      return true;
    },
    unregister() {},
  };
  const windows = [];
  const raisedWindows = [];
  const trays = [];
  const externalUrls = [];
  let mainReady;
  const ready = new Promise((resolve) => { mainReady = resolve; });
  app.setPath = (_name, value) => { app.userData = value; };
  app.getPath = (name) => name === 'appData' ? directory : app.userData;
  app.setName = () => {};
  app.setAppUserModelId = (value) => { app.appUserModelId = value; };
  app.whenReady = () => Promise.resolve();
  app.requestSingleInstanceLock = () => true;
  app.quit = () => { app.quitCalled = true; app.emit('before-quit'); };

  class FakeTray extends EventEmitter {
    constructor(icon) { super(); this.icon = icon; trays.push(this); }
    setToolTip(value) { this.tooltip = value; }
    setContextMenu(menu) { this.menu = menu; }
    isDestroyed() { return false; }
  }

  class FakeWindow extends EventEmitter {
    constructor(options) {
      super();
      this.options = options;
      this.hidden = options.show === false;
      this.webContents = new EventEmitter();
      this.webContents.setWindowOpenHandler = (handler) => { this.openLink = handler; };
      this.webContents.mainFrame = {};
      this.messages = [];
      this.webContents.send = (channel, reminders, ...args) => { this.message = { channel, reminders, args }; this.messages.push(this.message); };
      windows.push(this);
      if (windows.length === 1) mainReady();
    }
    loadFile(file) {
      if (file.endsWith('reminder.html') || file.endsWith('widget.html')) queueMicrotask(() => this.webContents.emit('did-finish-load'));
    }
    loadURL() {}
    isDestroyed() { return false; }
    setMinimumSize(w,h) { this.min = [w,h]; }
    setMaximumSize(w,h) { this.max = [w,h]; }
    setOpacity(value) { this.opacity = value; }
    setBounds(bounds) { this.bounds = bounds; }
    getBounds() { return this.bounds || { x: this.options.x, y: this.options.y, width: this.options.width, height: this.options.height }; }
    setIgnoreMouseEvents(value) { this.ignoreMouse = value; }
    isAlwaysOnTop() { return this.topmost; }
    setAlwaysOnTop(value) { this.topmost = value; }
    moveTop() { this.raised = true; raisedWindows.push(this); }
    isFocused() { return Boolean(this.focused); }
    showInactive() { this.shownWithoutFocus = true; this.hidden = false; }
    isVisible() { return !this.hidden; }
    hide() { this.hidden = true; }
    isMinimized() { return false; }
    show() { this.hidden = false; this.normalShows = (this.normalShows || 0) + 1; }
    focus() { this.focused = true; }
  }

  let applicationMenu;
  const Menu = {
    buildFromTemplate: items => items,
    setApplicationMenu(menu) {
      assert.equal(windows.length, 0, 'remove the default menu before creating any windows');
      applicationMenu = menu;
    },
  };
  const originalLoad = Module._load;
  Module._load = function (request, ...args) {
    if (request === 'electron') return { app, globalShortcut, ipcMain, BrowserWindow: FakeWindow, Tray: FakeTray, Menu, screen: { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }), getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }) }, shell: { openExternal: async (url) => { externalUrls.push(url); } } };
    return originalLoad.call(this, request, ...args);
  };
  try {
    require('../../src/electron/main.cjs');
  } finally {
    Module._load = originalLoad;
  }
  try {
    await ready;
    assert.equal(app.userData, path.join(directory, 'moment'));
    if (process.platform === 'win32') assert.equal(app.appUserModelId, require('../../package.json').build.appId);
    assert.equal(applicationMenu, null, 'the default menu must not reappear on Alt');
    const main = windows[0];
    assert.throws(()=>handlers.get('startup:write')({sender:{}},true),/Invalid sender/);
    assert.throws(()=>handlers.get('startup:read')({sender:{}}),/Invalid sender/);
    assert.deepEqual(main.openLink({ url: 'https://example.com/notes' }), { action: 'deny' });
    assert.deepEqual(main.openLink({ url: 'file:///notes.txt' }), { action: 'deny' });
    assert.deepEqual(externalUrls, ['https://example.com/notes']);
    assert.equal(trays.length, 1);
    let prevented = false;
    main.emit('close', { preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(main.hidden, true);
    assert.notEqual(app.quitCalled, true);
    ipcMain.emit('theme:sync', { sender: main.webContents, senderFrame: main.webContents.mainFrame }, 'light', '#854b24', 'sand');
    const start = new Date(Date.now() + 9 * 60000);
    const two = (value) => String(value).padStart(2, '0');
    const date = `${start.getFullYear()}-${two(start.getMonth() + 1)}-${two(start.getDate())}`;
    const time = `${two(start.getHours())}:${two(start.getMinutes())}`;
    ipcMain.emit('reminders:sync', { sender: main.webContents, senderFrame: main.webContents.mainFrame }, [{ id: 'test', title: 'Meeting', date, start: time, end: '23:59' }], {});
    await new Promise((resolve) => setImmediate(resolve));
    const overlay = windows[1];
    assert.equal(overlay.options.frame, false);
    assert.equal(overlay.options.alwaysOnTop, true);
    assert.equal(overlay.options.focusable, true);
    assert.equal(overlay.options.transparent, true);
    assert.equal(overlay.bounds.height, 172);
    assert.equal(overlay.shownWithoutFocus, true);
    assert.equal(overlay.ignoreMouse, false);
    assert.equal(overlay.topmost, true);
    assert.equal(overlay.raised, true);
    assert.equal(main.hidden, true);
    trays[0].emit('click');
    assert.equal(main.hidden, false);
    assert.equal(main.focused, true);
    main.hide();
    app.emit('second-instance');
    assert.equal(main.hidden, false);
    assert.equal(overlay.bounds.x, 1920 - 440 - 12);
    assert.equal(overlay.bounds.y, 12);
    assert.equal(overlay.message.reminders[0].title, 'Meeting');
    assert.equal(overlay.message.reminders[0].chime, true);
    assert.equal(overlay.options.webPreferences.autoplayPolicy, 'no-user-gesture-required');
    ipcMain.emit('snooze:sync', { sender: main.webContents, senderFrame: main.webContents.mainFrame }, 5);
    assert.equal(overlay.message.reminders[0].chime, false, 'changing settings must not replay the chime');
    assert.ok(overlay.messages.some((message) => message.channel === 'reminders:theme' && message.reminders === 'light'));
    assert.deepEqual(overlay.messages.filter(m=>m.channel==='reminders:theme').at(-1).args,['#854b24','sand']);
    assert.equal(typeof overlay.message.reminders[0].start, 'number');
    t.mock.timers.tick(8000);
    assert.equal(overlay.normalShows ?? 0, 0, 'keep focus on the current app when topmost works');
    assert.equal(overlay.hidden, false);
    const key = overlay.message.reminders[0].key;
    ipcMain.emit('reminders:snooze', { sender: overlay.webContents }, key);
    assert.equal(overlay.hidden, true);
    t.mock.timers.tick(5 * 60000 - 1);
    assert.equal(overlay.hidden, true);
    t.mock.timers.tick(1);
    assert.equal(overlay.hidden, false);
    assert.equal(overlay.message.reminders[0].chime, true, 'snooze plays a fresh chime');
    overlay.topmost = false;
    t.mock.timers.tick(500);
    assert.equal(overlay.normalShows, 1, 'raise a popup that lost its topmost flag');
    ipcMain.emit('reminders:dismiss', { sender: overlay.webContents }, key);
    assert.equal(overlay.hidden, true);

    const editable = { id: 'editable', title: 'Before', date, start: time, end: '23:59' };
    const source = { sender: main.webContents, senderFrame: main.webContents.mainFrame };
    ipcMain.emit('reminders:sound', source, false);
    ipcMain.emit('reminders:position', source, 'center');
    handlers.get('reminders:preview')(source);
    assert.equal(overlay.bounds.x, 740);
    ipcMain.emit('reminders:position', source, 'left');
    assert.equal(overlay.bounds.x, 12);
    ipcMain.emit('reminders:position', source, 'bottom');
    ipcMain.emit('reminders:position', { sender: overlay.webContents }, 'right');
    assert.equal(overlay.bounds.x, 12);
    assert.equal(overlay.message.reminders[0].kind, 'preview');
    assert.equal(overlay.message.reminders[0].chime, false);
    t.mock.timers.tick(8000);
    assert.equal(overlay.hidden, true);
    ipcMain.emit('reminders:sound', source, true);
    ipcMain.emit('snooze:sync', source, 2);
    ipcMain.emit('reminders:sync', source, [editable], {});
    assert.equal(overlay.bounds.x, 12);
    ipcMain.emit('reminders:position', source, 'right');
    assert.equal(overlay.bounds.x, 1468);
    assert.equal(overlay.message.reminders[0].title, 'Before');
    assert.equal(overlay.message.reminders[0].snoozeMinutes, 2);
    const editableKey = overlay.message.reminders[0].key;
    ipcMain.emit('reminders:snooze', { sender: overlay.webContents }, editableKey);
    t.mock.timers.tick(2 * 60000 - 1);
    assert.equal(overlay.hidden, true);
    t.mock.timers.tick(1);
    assert.equal(overlay.hidden, false);
    ipcMain.emit('reminders:sync', source, [{ ...editable, title: 'After', end: '23:30' }], {});
    assert.equal(overlay.message.reminders[0].title, 'After');
    assert.equal(overlay.message.reminders[0].endTime, '23:30');
    const later = new Date(start.getTime() + 30 * 60000);
    const laterDate = `${later.getFullYear()}-${two(later.getMonth() + 1)}-${two(later.getDate())}`;
    const laterTime = `${two(later.getHours())}:${two(later.getMinutes())}`;
    ipcMain.emit('reminders:sync', source, [{ ...editable, date: laterDate, start: laterTime }], {});
    assert.equal(overlay.hidden, true);

    const removable = { ...editable, id: 'removable' };
    ipcMain.emit('reminders:sync', source, [removable], {});
    const snoozeKey = overlay.message.reminders[0].key;
    ipcMain.emit('reminders:snooze', { sender: overlay.webContents }, snoozeKey);
    ipcMain.emit('reminders:sync', source, [], {});
    t.mock.timers.tick(5 * 60000);
    assert.equal(overlay.hidden, true);

    const today = new Date();
    const todayKey = `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`;
    ipcMain.emit('widget:sync', source, true, [{ id: 'widget-event', title: 'Widget task', date: todayKey, start: time, end: '23:59', color: 'blue' }], [{ id: 'blue', color: '#123abc' }], 'list', 'light',
      [{id:'site',favorite:true},{id:'doc',favorite:true},{id:'off',favorite:false}]);
    await new Promise((resolve) => setImmediate(resolve));
    const widget = windows[2];
    assert.equal(widget.options.frame, false);
    assert.notEqual(widget.options.alwaysOnTop, true);
    assert.equal(widget.shownWithoutFocus, true);
    assert.equal(widget.raised, true);
    widget.raised = false;
    raisedWindows.length = 0;
    main.focus();
    main.emit('focus');
    assert.deepEqual(raisedWindows, [widget, main]);
    assert.equal(widget.raised, true);
    assert.notEqual(widget.focused, true);
    assert.equal(widget.topmost, undefined);
    widget.raised = false;
    assert.equal(widget.message.channel, 'widget:display');
    assert.equal(widget.message.reminders.events[0].title, 'Widget task');
    assert.equal(widget.message.reminders.events[0].color, '#123abc');
    assert.equal(widget.message.reminders.theme, 'light');
    shortcut();
    assert.deepEqual(main.message.reminders,{type:'quick'});
    const widgetSource={sender:widget.webContents,senderFrame:widget.webContents.mainFrame};
    ipcMain.emit('widget:action',source,{type:'create',date:todayKey});
    assert.equal(main.message.reminders.type,'quick');
    ipcMain.emit('widget:action',widgetSource,{type:'add',title:'추가',date:todayKey});
    assert.equal(main.message.reminders.type,'quick');
    main.hidden = true;
    main.focused = false;
    const favoriteMove={type:'favorite-move',date:todayKey,id:'site',targetId:'doc',after:true};
    for(const patch of [{targetId:'site'},{id:'off'},{targetId:'missing'},{after:'false'}]){
      ipcMain.emit('widget:action',widgetSource,{...favoriteMove,...patch});
      assert.equal(main.message.reminders.type,'quick');
    }
    ipcMain.emit('widget:action',widgetSource,favoriteMove);
    assert.deepEqual(main.message.reminders,{type:'favorite-move',id:'site',targetId:'doc',after:true});
    assert.equal(main.hidden,true);
    ipcMain.emit('widget:action',widgetSource,{type:'add-favorite',date:todayKey});
    assert.equal(main.hidden,true);
    assert.equal(main.focused,false);
    assert.equal(main.message.reminders.type,'add-favorite');
    ipcMain.emit('widget:action',widgetSource,{type:'create',date:todayKey});
    assert.equal(main.hidden,true);
    assert.equal(main.focused,false);
    assert.deepEqual(main.message.reminders,{type:'create',date:todayKey,id:undefined});
    ipcMain.emit('widget:action',widgetSource,{type:'context',id:'widget-event',date:todayKey});
    assert.equal(main.message.reminders.type,'context');
    assert.equal(main.hidden,true);
    ipcMain.emit('widget:action',widgetSource,{type:'toggle',id:'widget-event',date:todayKey});
    assert.equal(main.message.reminders.id,'widget-event');
    ipcMain.emit('widget:hide', { sender: widget.webContents, senderFrame: widget.webContents.mainFrame });
    assert.equal(widget.hidden, true);
    assert.equal(main.message.channel, 'widget:visibility');
    assert.equal(main.message.reminders, false);
    assert.equal(widget.options.skipTaskbar, true);
    main.emit('focus');
    assert.equal(widget.hidden, true);
    assert.equal(widget.raised, false);
    assert.equal(widget.options.focusable, true);
    ipcMain.emit('widget:control', source, 'pinned', true);
    assert.equal(widget.topmost, undefined);
    ipcMain.emit('widget:control', widgetSource, 'pinned', true);
    assert.equal(widget.topmost, true);
    ipcMain.emit('widget:control', widgetSource, 'opacity', 0);
    assert.equal(widget.opacity, undefined);
    ipcMain.emit('widget:control', widgetSource, 'opacity', 67);
    assert.equal(widget.opacity, 0.67);
    const customBounds={x:120,y:80,width:838,height:513};
    widget.setBounds({...customBounds});
    toggleWidget();
    assert.equal(main.message.reminders, true);
    ipcMain.emit('widget:sync', source, true, [], [], 'calendar');
    assert.equal(widget.hidden, false);
    assert.equal(widget.focused, true);
    raisedWindows.length = 0;
    main.emit('focus');
    assert.deepEqual(raisedWindows, [widget]);
    toggleWidget();
    assert.equal(widget.hidden, true);
    trays[0].menu.find(item => item.label === '위젯 열기').click();
    ipcMain.emit('widget:sync', source, true, [], [], 'calendar');
    assert.equal(widget.hidden, false);
    assert.deepEqual(widget.getBounds(),customBounds);
    assert.deepEqual(widget.message.reminders.events, []);
    assert.equal(widget.message.reminders.layout, 'calendar');
    assert.equal(widget.message.reminders.calendar.days.length, 42);
    const month = widget.message.reminders.calendar.month;
    ipcMain.emit('widget:month', { sender: widget.webContents, senderFrame: widget.webContents.mainFrame }, 1);
    assert.equal(widget.message.reminders.calendar.month, month === 12 ? 1 : month + 1);
    ipcMain.emit('widget:sync', source, true, [], [], 'list');
    assert.equal(widget.message.reminders.layout,'list');
    assert.deepEqual(widget.getBounds(),customBounds);
    trays[0].menu.find((item) => item.label === '종료').click();
    assert.equal(app.quitCalled, true);
    let blockedQuit = false;
    main.emit('close', { preventDefault: () => { blockedQuit = true; } });
    assert.equal(blockedQuit, false);
  } finally {
    app.emit('before-quit');
    const profile = path.join(directory, 'moment');
    const history = path.join(profile, 'reminder-history.json');
    fs.rmSync(path.join(profile, 'widget-window.json'), { force: true });
    if (fs.existsSync(history)) fs.unlinkSync(history);
    if (fs.existsSync(profile)) fs.rmdirSync(profile);
    fs.rmdirSync(directory);
  }
});
