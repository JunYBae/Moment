const {contextBridge,ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('widgetNotice',{
  init:()=>ipcRenderer.invoke('notice:init'),
  ready:height=>ipcRenderer.send('notice:ready',height),
  finish:accepted=>ipcRenderer.send('notice:finish',accepted===true),
});
