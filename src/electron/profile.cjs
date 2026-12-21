const path = require('node:path');

function runtimeProfile(appData, packaged, argv) {
  const dev = !packaged;
  return {
    dev,
    useServer: dev && argv.includes('--dev'),
    directory: path.join(appData, dev ? 'moment-dev' : 'moment'),
    name: dev ? 'Moment Dev' : 'Moment',
    appId: dev ? 'app.moment.desktop.dev' : 'app.moment.desktop',
    widgetShortcut: dev ? 'Control+Alt+Shift+W' : 'Control+Alt+W',
    shortcut: dev ? 'Control+Alt+Shift+M' : 'Control+Alt+M',
  };
}

function loginStartup(app, profile, platform = process.platform) {
  const available = platform === 'win32' && !profile.dev;
  // Keep the registration name stable when a ZIP release moves to a new folder.
  const options = {path:process.execPath, args:[]};
  function read() {
    if (!available) return null;
    const state = app.getLoginItemSettings(options);
    const entry = state.launchItems.find(item=>item.name===profile.appId);
    return Boolean(state.openAtLogin && (entry ? entry.enabled : state.executableWillLaunchAtLogin));
  }
  function write(enabled) {
    if (typeof enabled !== 'boolean') throw new TypeError('Invalid startup preference');
    if (!available) return null;
    app.setLoginItemSettings({...options,name:profile.appId,openAtLogin:enabled,enabled});
    return read();
  }
  return {read,write};
}

module.exports = { runtimeProfile, loginStartup };
