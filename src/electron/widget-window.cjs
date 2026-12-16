const fs = require('node:fs');
const path = require('node:path');

const HEADER = 58;
const MIN = 300;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const validBounds = b => b && ['x','y','width','height'].every(key => Number.isInteger(b[key]) && Math.abs(b[key]) < 100000)
  && b.width >= MIN && b.height >= MIN;

function widgetPreferences(directory, screen, dev) {
  const file = path.join(directory, 'widget-window.json');
  let saved;
  try { saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* First run or invalid preferences. */ }
  const state = {
    pinned: saved?.pinned === true,
    collapsed: saved?.collapsed === true,
    opacity: Number.isInteger(saved?.opacity) ? clamp(saved.opacity, 40, 100) : 100,
    bounds: validBounds(saved?.bounds) ? saved.bounds : null,
  };
  let timer;
  function flush() {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
    try {
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(state));
      fs.renameSync(file + '.tmp', file);
    } catch (error) { console.warn('위젯 창 설정 저장 실패', error.code); }
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(flush, 200);
  }
  function remember(win) {
    if (win.isDestroyed() || win.isMinimized()) return;
    const bounds = win.getBounds();
    // A folded window still owns its expanded height.
    if (state.collapsed) bounds.height = state.bounds.height;
    if (!validBounds(bounds)) return;
    // Fractional Windows scaling rounds the native rectangle outwards.
    // Feeding those 1-DIP differences back into setBounds grows each fold.
    if (state.bounds) {
      for (const key of ['x','y','width','height']) {
        if (Math.abs(bounds[key] - state.bounds[key]) <= 1) bounds[key] = state.bounds[key];
      }
    }
    state.bounds = bounds;
    schedule();
  }
  function fit(layout, resetSize = false) {
    const prev = state.bounds;
    const area = (prev ? screen.getDisplayMatching(prev) : screen.getPrimaryDisplay()).workArea;
    const size = resetSize ? null : prev;
    const width = clamp(size?.width ?? (layout === 'calendar' ? 720 : 350), MIN, area.width);
    const height = clamp(size?.height ?? (layout === 'calendar' ? 600 : 470), MIN, area.height);
    const left = prev ? prev.x + prev.width - width : dev ? area.x + 24 : area.x + area.width - width - 24;
    const top = prev?.y ?? area.y + Math.floor((area.height - height) / 2);
    const x = clamp(left, area.x, area.x + area.width - width);
    const y = clamp(top, area.y, area.y + area.height - (state.collapsed ? HEADER : height));
    state.bounds = { x, y, width, height };
    return { ...state.bounds, height: state.collapsed ? HEADER : height };
  }
  function resize(win, layout, resetSize = false) {
    const bounds = fit(layout, resetSize);
    win.setMinimumSize(MIN, HEADER);
    win.setMaximumSize(32767, 32767);
    win.setBounds(bounds);
    if (state.collapsed) win.setMaximumSize(32767, HEADER);
    else win.setMinimumSize(MIN, MIN);
    schedule();
  }
  function control(win, layout, key, value) {
    if (key === 'opacity' && Number.isInteger(value) && value >= 40 && value <= 100) {
      state.opacity = value;
      win.setOpacity(value / 100);
    } else if (key === 'pinned' && typeof value === 'boolean') {
      state.pinned = value;
      win.setAlwaysOnTop(value);
    } else if (key === 'collapsed' && typeof value === 'boolean') {
      remember(win);
      state.collapsed = value;
      resize(win, layout);
    } else return;
    schedule();
    win.webContents.send('widget:controls', controls());
  }
  function controls() {
    const { pinned, collapsed, opacity } = state;
    return { pinned, collapsed, opacity };
  }
  return { fit, resize, remember, flush, control, controls };
}

module.exports = { widgetPreferences, HEADER };
