const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { widgetPreferences, HEADER } = require('../../src/electron/widget-window.cjs');

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'moment-widget-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const display = () => ({ workArea: { x: 0, y: 0, width: 1280, height: 720 } });
  const screen = { getDisplayMatching: display, getPrimaryDisplay: display };
  const load = () => widgetPreferences(directory, screen, false);
  const win = {
    isMinimized: () => false, isDestroyed: () => false,
    getBounds() { return { ...this.bounds }; },
    setBounds(b) { this.bounds = b; },
    setMinimumSize() {}, setMaximumSize() {}, setOpacity() {}, setAlwaysOnTop() {},
    webContents: { send() {} },
  };
  return { directory, load, win };
}

test('folded widget keeps expanded size, position, pin and opacity across restarts', t => {
  const { load, win } = fixture(t);
  const prefs = load();
  win.bounds = { x: 74, y: 60, width: 412, height: 480 };
  prefs.control(win,'list','pinned',true);
  prefs.control(win,'list','opacity',61);
  prefs.control(win,'list','collapsed',true);
  assert.equal(win.bounds.height, HEADER);
  win.bounds.x = 105;
  prefs.remember(win);
  prefs.flush();
  const restored = load();
  assert.deepEqual(restored.controls(), { pinned:true, monthDots:true, favorites:true, opacity:61, collapsed:true, upward:false });
  win.bounds = restored.fit('list');
  assert.equal(win.bounds.height, HEADER);
  restored.control(win,'list','collapsed',false);
  restored.flush();
  assert.deepEqual(win.bounds, { x:105, y:60, width:412, height:480 });
});

test('disconnected monitor, corrupted settings and invisible opacity have safe fallbacks', t => {
  const { directory, load } = fixture(t);
  const file = path.join(directory,'widget-window.json');
  fs.writeFileSync(file, '{');
  assert.equal(load().fit('list').width,350);
  fs.writeFileSync(file, JSON.stringify({ bounds:{x:-1900,y:900,width:450,height:390}, opacity:0 }));
  const prefs = load();
  assert.equal(prefs.controls().opacity,40);
  assert.deepEqual(prefs.fit('list'), { x:0, y:330, width:450, height:390 });
});

test('fractional display scaling does not accumulate when folding repeatedly', t => {
  const { load, win } = fixture(t);
  const prefs = load();
  const initial = prefs.fit('list');
  win.bounds = initial;
  win.getBounds = () => ({ ...win.bounds, width:win.bounds.width+1, height:win.bounds.height+1 });
  for (let i = 0; i < 10; i++) {
    prefs.control(win, 'list', 'collapsed', true);
    prefs.control(win, 'list', 'collapsed', false);
  }
  assert.deepEqual(win.bounds, initial);
  prefs.flush();
});

test('bottom tab stays in place when the calendar opens above it, including after restart', t => {
  const {load,win} = fixture(t);
  let prefs = load();
  win.bounds = prefs.fit('calendar');
  prefs.control(win,'calendar','collapsed',true);
  win.bounds.y = 650;
  prefs.remember(win);
  const tab = {...win.bounds};
  prefs.control(win,'calendar','collapsed',false);
  assert.deepEqual(win.bounds, {...tab, y:650 + HEADER - 600, height:600});
  assert.equal(prefs.controls().upward,true);
  prefs.flush();
  prefs = load();
  assert.deepEqual(prefs.fit('calendar'),win.bounds);
  prefs.control(win,'calendar','collapsed',true);
  assert.deepEqual(win.bounds,tab);
  win.bounds.y = 120;
  prefs.remember(win);
  assert.equal(prefs.controls().upward,false);
  prefs.control(win,'calendar','collapsed',false);
  assert.deepEqual(win.bounds,{...tab,y:120,height:600});
  prefs.flush();
});

test('limited space uses the larger side without losing the preferred height', t => {
  const {load,win} = fixture(t);
  const prefs = load();
  win.bounds = prefs.fit('calendar');
  prefs.control(win,'calendar','collapsed',true);
  for (const [y,top,height] of [[300,300,420],[400,0,458],[660,118,600]]) {
    win.bounds.y = y;
    prefs.remember(win);
    prefs.control(win,'calendar','collapsed',false);
    assert.equal(win.bounds.y,top);
    assert.equal(win.bounds.height,height);
    prefs.remember(win);
    prefs.control(win,'calendar','collapsed',true);
    assert.equal(win.bounds.y,y);
  }
  prefs.flush();
});

test('upward list keeps its tab under fractional scaling and after a calendar layout change', t => {
  const { load, win } = fixture(t);
  const prefs = load();
  win.bounds = prefs.fit('list');
  prefs.control(win,'list','collapsed',true);
  win.bounds.y = 635;
  win.getBounds = () => ({...win.bounds, height:win.bounds.height + 1, width:win.bounds.width + 1});
  prefs.remember(win);
  for (let i = 0; i < 10; i++) {
    prefs.control(win,'list','collapsed',false);
    assert.equal(win.bounds.y + win.bounds.height,635 + HEADER);
    prefs.control(win,'list','collapsed',true);
    assert.equal(win.bounds.y,635);
  }
  prefs.remember(win);
  prefs.control(win,'calendar','collapsed',false);
  assert.equal(win.bounds.width,800);
  assert.equal(win.bounds.height,470);
  assert.equal(win.bounds.y + win.bounds.height,635 + HEADER);
  prefs.flush();
});

test('upward widget follows moved tab on an offset display and adjusts to taskbar changes', t => {
  const { directory,win } = fixture(t);
  const workArea = {x:-1280,y:-900,width:1280,height:850};
  const display = () => ({ workArea });
  const prefs = widgetPreferences(directory,{getDisplayMatching:display,getPrimaryDisplay:display},false);
  win.bounds = prefs.fit('calendar');
  prefs.control(win,'calendar','collapsed',true);
  win.bounds.y = -110;
  prefs.control(win,'calendar','collapsed',false);
  assert.equal(win.bounds.y,-652);
  win.bounds.y -= 40;
  prefs.remember(win);
  prefs.control(win,'calendar','collapsed',true);
  assert.equal(win.bounds.y,-150);
  workArea.height = 780;
  prefs.resize(win,'calendar');
  assert.equal(win.bounds.y,-120-HEADER);
  prefs.control(win,'calendar','collapsed',false);
  assert.equal(win.bounds.y,-720);
  prefs.flush();
});

test('settings can save opacity and favorites while widget is closed',t=>{
  const {load}=fixture(t);
  const prefs=load();
  prefs.control(null,'list','monthDots',false);
  prefs.control(null,'list','monthDots','false');
  prefs.control(null,'list','opacity',64);
  prefs.control(null,'list','favorites',false);
  prefs.control(null,'list','opacity',39);
  prefs.control(null,'list','favorites','true');
  prefs.flush();
  const restored=load().controls();
  assert.equal(restored.monthDots,false);
  assert.equal(restored.opacity,64);
  assert.equal(restored.favorites,false);
});

test('custom widget bounds survive layout switches in both directions, folding and restart',t=>{
  const {load,win}=fixture(t);
  const prefs=load();
  const custom={x:73,y:54,width:876,height:529};
  win.bounds={...custom};
  prefs.remember(win);
  for(const layout of ['calendar','list','calendar']){
    prefs.resize(win,layout);
    assert.deepEqual(win.bounds,custom);
  }
  prefs.control(win,'calendar','collapsed',true);
  prefs.control(win,'list','collapsed',false);
  assert.deepEqual(win.bounds,custom);
  prefs.flush();
  assert.deepEqual(load().fit('list'),custom);
  assert.deepEqual(load().fit('calendar'),custom);
});

test('calendar enforces minimum size when switching from a small list and restores list limits', t=>{
  const {load,win}=fixture(t);
  const prefs=load();
  win.setMinimumSize=(w,h)=>{win.min=[w,h]};
  win.bounds={x:830,y:20,width:320,height:340};
  prefs.remember(win);
  prefs.resize(win,'calendar');
  assert.deepEqual(win.min,[800,460]);
  assert.deepEqual(win.bounds,{x:350,y:20,width:800,height:460});
  prefs.resize(win,'list');
  assert.deepEqual(win.min,[300,300]);
  assert.equal(win.bounds.width,800);
  prefs.flush();
});
