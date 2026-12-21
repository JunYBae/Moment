const {contextBridge,ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('widgetEditor',{
  init:()=>ipcRenderer.invoke('editor:init'),
  resize:height=>ipcRenderer.send('editor:height',height),
  save:(item,scope)=>ipcRenderer.invoke('editor:save',item,scope),
  remove:scope=>ipcRenderer.invoke('editor:delete',scope),
  categories:items=>ipcRenderer.send('editor:categories',items),
  page:id=>ipcRenderer.send('editor:page',id),
});
