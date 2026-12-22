const {contextBridge,ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('widgetEditor',{
  onTheme:callback=>{
    const listener=(_,appearance)=>callback(appearance);
    ipcRenderer.on('editor:theme',listener);
    return ()=>ipcRenderer.removeListener('editor:theme',listener);
  },
  pickShortcut:type=>ipcRenderer.invoke('editor:pick-shortcut',type),
  inspectShortcutPath:target=>ipcRenderer.invoke('editor:inspect-shortcut',target),
  init:()=>ipcRenderer.invoke('editor:init'),
  resize:height=>ipcRenderer.send('editor:height',height),
  save:(item,scope)=>ipcRenderer.invoke('editor:save',item,scope),
  remove:scope=>ipcRenderer.invoke('editor:delete',scope),
  categories:(items,autoEnabled)=>ipcRenderer.send('editor:categories',items,autoEnabled),
  page:id=>ipcRenderer.send('editor:page',id),
});
