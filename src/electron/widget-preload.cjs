const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopWidget', {
  onUpdate: (callback) => ipcRenderer.on('widget:display', (_event, payload) => callback(payload)),
  action: action=>ipcRenderer.send('widget:action',action),
  open: () => ipcRenderer.send('widget:open'),
  hide: () => ipcRenderer.send('widget:hide'),
  changeMonth: (step) => ipcRenderer.send('widget:month', step),
});
