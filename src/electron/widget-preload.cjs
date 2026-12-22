const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopWidget', {
  development: process.argv.includes('--moment-dev'),
  openFavorite:id=>ipcRenderer.invoke('widget:favorite',id),
  control: (key, value) => ipcRenderer.send('widget:control', key, value),
  onControls: callback => ipcRenderer.on('widget:controls', (_, state) => callback(state)),
  onUpdate: (callback) => ipcRenderer.on('widget:display', (_event, payload) => callback(payload)),
  action: action=>ipcRenderer.send('widget:action',action),
  open: () => ipcRenderer.send('widget:open'),
  hide: () => ipcRenderer.send('widget:hide'),
  changeMonth: (step) => ipcRenderer.send('widget:month', step),
});
