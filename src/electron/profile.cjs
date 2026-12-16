const path = require('node:path');

function runtimeProfile(appData, packaged, argv) {
  const dev = !packaged;
  return {
    dev,
    useServer: dev && argv.includes('--dev'),
    directory: path.join(appData, dev ? 'moment-dev' : 'moment'),
    name: dev ? 'Moment Dev' : '모먼트',
    appId: dev ? 'app.moment.desktop.dev' : 'app.moment.desktop',
    widgetShortcut: dev ? 'Control+Alt+Shift+W' : 'Control+Alt+W',
    shortcut: dev ? 'Control+Alt+Shift+M' : 'Control+Alt+M',
  };
}

module.exports = { runtimeProfile };
