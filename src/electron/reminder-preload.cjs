const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('reminderOverlay', {
  development: process.argv.includes('--moment-dev'),
  onUpdate: (callback) => ipcRenderer.on('reminders:display', (_event, reminders) => callback(reminders)),
  onLanguage: callback=>ipcRenderer.on('reminders:language',(_,language)=>callback(language)),
  onTheme: (callback) => ipcRenderer.on('reminders:theme', (_event, theme, accent, palette) => callback(theme, accent, palette)),
  dismiss: (key) => ipcRenderer.send('reminders:dismiss', key),
  snooze: (key) => ipcRenderer.send('reminders:snooze', key),
});
