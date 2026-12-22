const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('moment', {
  pickShortcut:type=>ipcRenderer.invoke('shortcut:pick',type),
  inspectShortcutPath:target=>ipcRenderer.invoke('shortcut:inspect',target),
  inspectShortcut:file=>ipcRenderer.invoke('shortcut:inspect',webUtils.getPathForFile(file)),
  openShortcut:(type,target,reveal)=>ipcRenderer.invoke('shortcut:open',type,target,reveal),
  development: process.argv.includes('--moment-dev'),
  version: process.argv.find(arg => arg.startsWith('--moment-version='))?.split('=')[1],
  openWidgetEditor: data=>ipcRenderer.send('editor:open',data),
  widgetSaveResult: ok=>ipcRenderer.send('editor:result',ok),
  onAction: callback => {
    const listener=(_,action)=>callback(action);
    ipcRenderer.on('moment:action',listener);
    return ()=>ipcRenderer.removeListener('moment:action',listener);
  },
  readStartup: () => ipcRenderer.invoke('startup:read'),
  setStartup: enabled => ipcRenderer.invoke('startup:write',enabled),
  previewReminder: () => ipcRenderer.invoke('reminders:preview'),
  setReminderPosition: position => ipcRenderer.send('reminders:position', position),
  setReminderSound: (enabled,volume) => ipcRenderer.send('reminders:sound',enabled,volume),
  syncReminderEvents: (events, previousSeen) => ipcRenderer.send('reminders:sync', events, previousSeen),
  syncLanguage: language => ipcRenderer.send('language:sync',language),
  syncTheme: (theme,accent,palette,fill) => ipcRenderer.send('theme:sync', theme,accent,palette,fill),
  syncSnoozeMinutes: (minutes) => ipcRenderer.send('snooze:sync', minutes),
  saveOriginal: (url,name)=>ipcRenderer.invoke('media:save',url,name),
  startFile: type=>ipcRenderer.invoke('media:start',type),
  appendFile: (id,chunk)=>ipcRenderer.invoke('media:append',id,chunk),
  finishFile: (id,size)=>ipcRenderer.invoke('media:finish',id,size),
  stageBackup: ()=>ipcRenderer.invoke('backup:stage'),
  cancelBackup: ()=>ipcRenderer.invoke('backup:cancel'),
  exportBackup: (content) => ipcRenderer.invoke('backup:export', content),
  chooseBackup: () => ipcRenderer.invoke('backup:choose'),
  resetReminders: () => ipcRenderer.invoke('backup:reset-reminders'),
  syncWidget: (enabled, events, categories, layout, palette, favorites) => ipcRenderer.send('widget:sync', enabled, events, categories, layout, palette, favorites),
  setWidgetPreference:(key,value)=>ipcRenderer.send('widget:preference',key,value),
  onWidgetPreferences:callback=>{
    const listener=(_,prefs)=>callback(prefs);
    ipcRenderer.on('widget:preferences',listener);
    return ()=>ipcRenderer.removeListener('widget:preferences',listener);
  },
  showWidget: () => ipcRenderer.send('widget:show'),
  onWidgetVisibility: callback => {
    const listener = (_, enabled) => callback(enabled);
    ipcRenderer.on('widget:visibility', listener);
    return () => ipcRenderer.removeListener('widget:visibility', listener);
  },
});

function records(action, payload) {
  const result = ipcRenderer.sendSync('records:sync', action, payload);
  if (!result?.ok) throw new Error('저장소를 열거나 변경할 수 없습니다.');
  return result.rows;
}

contextBridge.exposeInMainWorld('momentRecords', {
  load: () => records('load'),
  loadIndex: () => records('loadIndex'),
  pageBlocks: id => records('pageBlocks', id),
  pageText: (ids, preview) => records('pageText', {ids,preview}),
  commit: payload => records('commit', payload),
  outlook: () => records('outlook'),
  editOutlook: event => records('editOutlook', event),
  disconnectOutlook: () => records('disconnectOutlook'),
  outlookInterval: minutes => records('outlookInterval', minutes),
  syncOutlook: () => ipcRenderer.invoke('outlook:sync'),
});
