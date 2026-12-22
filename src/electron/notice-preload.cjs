const {contextBridge,ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('widgetNotice',{
  onTheme:callback=>{
    const listener=(_,appearance)=>callback(appearance);
    ipcRenderer.on('editor:theme',listener);
    return ()=>ipcRenderer.removeListener('editor:theme',listener);
  },
  init:()=>ipcRenderer.invoke('notice:init'),
  ready:height=>ipcRenderer.send('notice:ready',height),
  finish:accepted=>ipcRenderer.send('notice:finish',accepted===true),
});
