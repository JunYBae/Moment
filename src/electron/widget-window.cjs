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
    upward: saved?.upward === true,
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
  // bounds.y always tracks the folded tab. The native window may start above it.
  let fittedHeight;
  let applying = false;
  function workArea(tab) {
    return (tab ? screen.getDisplayMatching({...tab, height:HEADER}) : screen.getPrimaryDisplay()).workArea;
  }
  function placement(tab, area) {
    const down = area.y + area.height - tab.y;
    const up = tab.y + HEADER - area.y;
    const upward = down < tab.height && up > down;
    return { upward, height: Math.min(tab.height, upward ? up : down) };
  }
  function notify(win) {
    win.webContents.send('widget:controls', controls());
  }
  function remember(win) {
    if (applying || win.isDestroyed() || win.isMinimized()) return;
    const bounds = win.getBounds();
    const sameHeight = Math.abs(bounds.height - fittedHeight) <= 1;
    const prev = state.bounds;
    if (!state.collapsed && state.upward) bounds.y += bounds.height - HEADER;
    // Temporary work-area limits must not overwrite the user's chosen height.
    if (prev && (state.collapsed || sameHeight)) {
      bounds.height = prev.height;
    }
    if (!validBounds(bounds)) return;
    if (prev) {
      // Windows can round both edges by a DIP under fractional scaling.
      for (const key of ['x','y','width','height']) {
        if (Math.abs(bounds[key] - prev[key]) <= 1) bounds[key] = prev[key];
      }
    }
    state.bounds = bounds;
    if (state.collapsed) {
      const { upward } = placement(bounds, workArea(bounds));
      if (state.upward !== upward) {
        state.upward = upward;
        notify(win);
      }
    } else if (!sameHeight) {
      fittedHeight = bounds.height;
    }
    schedule();
  }
  function fit(layout, resetSize = false) {
    const prev = state.bounds;
    const area = workArea(prev);
    const size = resetSize ? null : prev;
    const width = clamp(size?.width ?? (layout === 'calendar' ? 720 : 350), MIN, area.width);
    const height = size?.height ?? (layout === 'calendar' ? 600 : 470);
    const left = prev ? prev.x + prev.width - width : dev ? area.x + 24 : area.x + area.width - width - 24;
    const top = prev?.y ?? area.y + Math.floor((area.height - Math.min(height,area.height)) / 2);
    const x = clamp(left, area.x, area.x + area.width - width);
    const bottom = area.y + area.height;
    let y = clamp(top, area.y, bottom - HEADER);
    if (!state.collapsed && top >= bottom) y = Math.max(area.y, bottom - height);
    state.bounds = { x, y, width, height };
    const position = placement(state.bounds, area);
    state.upward = position.upward;
    fittedHeight = position.height;
    return { x, y: state.upward && !state.collapsed ? y + HEADER - fittedHeight : y,
      width, height: state.collapsed ? HEADER : fittedHeight };
  }
  function resize(win, layout, resetSize = false) {
    const bounds = fit(layout, resetSize);
    applying = true;
    try {
      win.setMinimumSize(MIN, HEADER);
      win.setMaximumSize(32767, 32767);
      win.setBounds(bounds);
      if (state.collapsed) win.setMaximumSize(32767, HEADER);
      else win.setMinimumSize(MIN, Math.min(MIN, bounds.height));
    } finally {
      applying = false;
    }
    schedule();
    notify(win);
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
      return resize(win, layout);
    } else return;
    schedule();
    notify(win);
  }
  function controls() {
    const { pinned, collapsed, opacity } = state;
    return { pinned, collapsed, opacity, upward:state.upward };
  }
  return { fit, resize, remember, flush, control, controls };
}

module.exports = { widgetPreferences, HEADER };
