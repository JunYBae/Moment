const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { widgetPreferences, HEADER } = require('./widget-window.cjs');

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
  assert.deepEqual(restored.controls(), { pinned:true, opacity:61, collapsed:true });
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
