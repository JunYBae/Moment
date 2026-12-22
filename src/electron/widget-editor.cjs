const { t, getLanguage } = require('./language.js');
const path = require('node:path');

function editorBounds(widget, area, requestedHeight, requestedWidth = 535) {
  const width = Math.min(requestedWidth, area.width);
  const height = Math.min(Math.ceil(requestedHeight), area.height);
  const right = widget.x + widget.width + 8;
  const left = widget.x - width - 8;
  const maxX = area.x + area.width - width;
  const x = Math.max(area.x, Math.min(maxX, right <= maxX ? right : left >= area.x ? left
    : widget.x + widget.width - width));
  const y = Math.max(area.y, Math.min(area.y + area.height - height, widget.y + widget.height - height));
  return {x,y,width,height};
}

function registerWidgetEditor({BrowserWindow, ipcMain, screen, Menu, dialog, isWindowFrame, main, widget, useServer, showMainWindow}) {
  let popup, initial, pending, notice;

  function loadWindow(win) {
    win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
    win.webContents.on('will-navigate',event=>event.preventDefault());
    return useServer ? win.loadURL('http://127.0.0.1:5173') : win.loadFile(path.join(__dirname,'../../dist/index.html'));
  }

  function promptUser(owner, {theme,accent}, options) {
    if (notice || !owner || owner.isDestroyed()) return Promise.resolve(false);
    const win = new BrowserWindow({
      width:442, height:480, parent:owner, modal:true, show:false, frame:false, transparent:true,
      resizable:false, skipTaskbar:true, minimizable:false, maximizable:false, alwaysOnTop:owner.isAlwaysOnTop(),
      webPreferences:{preload:path.join(__dirname,'notice-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true},
    });
    notice = {win,owner,data:{theme,accent,options,language:getLanguage()},accepted:false};
    return new Promise(resolve=>{
      const cancel = () => { if (!win.isDestroyed()) win.destroy(); };
      owner.once('closed',cancel);
      win.webContents.once('render-process-gone',cancel);
      win.once('closed',()=>{
        owner.removeListener('closed',cancel);
        const accepted = notice.accepted && !owner.isDestroyed();
        notice = null;
        resolve(accepted);
      });
      loadWindow(win).catch(cancel);
    });
  }

  ipcMain.handle('notice:init',event=>isWindowFrame(event,notice?.win) ? notice.data : null);
  ipcMain.on('notice:ready',(event,height)=>{
    if (!notice || !isWindowFrame(event,notice.win) || !Number.isFinite(height) || height<=0) return;
    const {win,owner} = notice;
    const anchor = owner.getBounds();
    const area = screen.getDisplayMatching(anchor).workArea;
    const next = editorBounds(anchor,area,height+32,442);
    if (owner===popup) {
      next.x = Math.max(area.x,Math.min(area.x+area.width-next.width,anchor.x+Math.round((anchor.width-next.width)/2)));
      next.y = Math.max(area.y,Math.min(area.y+area.height-next.height,anchor.y+Math.round((anchor.height-next.height)/2)));
    }
    win.setBounds(next);
    win.show();
  });
  ipcMain.on('notice:finish',(event,accepted)=>{
    if (!notice || !isWindowFrame(event,notice.win)) return;
    notice.accepted = accepted===true;
    notice.win.close();
  });
  const bounds = height => {
    const anchor = widget().getBounds();
    return editorBounds(anchor, screen.getDisplayMatching(anchor).workArea, height);
  };
  const send = action => main().webContents.send('moment:action',action);
  function commit(item,scope,remove,original,type='widget-save') {
    if (pending) return Promise.resolve(false);
    return new Promise(resolve=>{
      pending = resolve;
      send({type,item,scope,remove,original});
    });
  }

  async function removeEvent(data,scope,owner) {
    const target = scope==='series' && data.series ? data.series : data.event;
    if (!target || target.outlook || pending) return false;
    const message = data.series
      ? scope==='series' ? t("전체 반복 일정을 삭제할까요?") : t("이 날짜의 일정만 삭제할까요?")
      : t("이 일정을 삭제할까요?");
    const entireSeries = data.series && scope==='series';
    if (!await promptUser(owner,data,{
      title:message, subject:target.title || t("제목 없음"), icon:'trash', danger:true,
      detail:entireSeries ? t("이 일정의 모든 반복 회차가 삭제됩니다.") : data.series ? t("다른 날짜의 반복 일정은 유지됩니다.") : null,
      accept:entireSeries ? t("전체 삭제") : t("삭제"),
    })) return false;
    const ok = await commit(target,scope,true,data.series || target);
    if (!ok) await promptUser(owner,data,{
      title:t("일정을 삭제하지 못했습니다"), detail:t("현재 일정을 확인한 뒤 다시 시도해 주세요."), cancel:null, accept:t("확인"),
    });
    return ok;
  }

  ipcMain.on('editor:open', (event, data) => {
    if (notice || !isWindowFrame(event,main()) || !widget()?.isVisible()) return;
    if (data.shortcut) {
      if (!data.shortcut.edit) return open(data);
      const owner=widget();
      const {item}=data.shortcut;
      Menu.buildFromTemplate([
        {label:t("수정"),click:()=>open(data)},
        {label:t("삭제"),click:async()=>{
          if (pending || !await promptUser(owner,data,{
            title:t('바로가기를 삭제할까요?'),subject:item.name,icon:'trash',danger:true,
            detail:t('원본 파일과 폴더는 그대로 유지됩니다.'),accept:t('삭제'),
          })) return;
          if (await commit(null,null,true,data.shortcut,'favorite-save')) {
            if (initial?.shortcut?.item.id===item.id) popup.close();
          } else await promptUser(owner,data,{title:t('바로가기를 저장하지 못했습니다.'),cancel:null,accept:t('확인')});
        }},
      ]).popup({window:owner});
      return;
    }
    if (!data.event) return open(data);
    const owner = widget();
    const remove = scope => async () => {
      if (!await removeEvent(data,scope,owner)) return;
      if (initial?.event?.id===data.event.id || (scope==='series' && data.series && initial?.series?.id===data.series.id)) popup.close();
    };
    const deletion = data.series && !data.event.outlook
      ? {submenu:[{label:t("이 일정만"),click:remove('occurrence')},{label:t("전체 반복 일정"),click:remove('series')}]}
      : {enabled:!data.event.outlook,click:remove('series')};
    Menu.buildFromTemplate([
      {label:t("수정"),click:()=>open(data)},
      {label:t("삭제"),...deletion},
    ]).popup({window:owner});
  });

  async function open(data) {
    if (popup && !popup.isDestroyed()) {
      popup.focus();
      if (pending || (initial.shortcut || data.shortcut
        ? (initial.shortcut && data.shortcut && ((!initial.shortcut.edit && !data.shortcut.edit) || initial.shortcut.item.id===data.shortcut.item.id))
        : initial.event?.id===data.event?.id)) return;
      const previous = popup;
      const accepted = await promptUser(previous,data,{
        title:data.shortcut?(data.shortcut.edit?t("바로가기 수정"):t("바로가기 추가")):t("다른 일정으로 전환할까요?"), subject:data.shortcut ? data.shortcut.item.name : data.event?.title || t("새 할 일"),
        detail:t("현재 편집 중인 내용을 저장하지 않고 닫습니다."), danger:true, accept:t("전환"),
      });
      if (!accepted || previous!==popup || pending) return;
      previous.once('closed',()=>open(data));
      previous.close();
      return;
    }
    if (!widget()?.isVisible()) return;
    initial = data;
    const win = popup = new BrowserWindow({
      ...bounds(550), parent:widget(), show:false, frame:false, resizable:false,
      skipTaskbar:true, minimizable:false, maximizable:false, alwaysOnTop:widget().isAlwaysOnTop(),
      webPreferences:{preload:path.join(__dirname,'editor-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true},
    });
    win.once('closed', () => {
      popup = initial = null;
    });
    loadWindow(win).catch(()=>{ if (!win.isDestroyed()) win.destroy(); });
  }
  ipcMain.handle('editor:init',event=>isWindowFrame(event,popup) ? initial : null);
  ipcMain.on('editor:height',(event,height)=>{
    if (!isWindowFrame(event,popup) || !widget() || !Number.isFinite(height) || height <= 0) return;
    const next = bounds(height);
    if (popup.isVisible()) {
      const current = popup.getBounds();
      if (current.height === next.height) return;
      const area = screen.getDisplayMatching(current).workArea;
      next.x = current.x;
      next.y = Math.max(area.y,Math.min(current.y,area.y + area.height - next.height));
    }
    popup.setBounds(next);
    if (!popup.isVisible()) popup.show();
  });
  ipcMain.handle('editor:pick-shortcut',async(event,type)=>{
    if (!isWindowFrame(event,popup) || !initial?.shortcut || !['file','folder'].includes(type)) return null;
    const result=await dialog.showOpenDialog(popup,{properties:[type==='file'?'openFile':'openDirectory']});
    return result.canceled ? null : result.filePaths[0];
  });
  ipcMain.handle('editor:inspect-shortcut',(event,target)=>{
    if (!isWindowFrame(event,popup) || !initial?.shortcut) return null;
    return require('./shortcuts.cjs').inspect(target);
  });
  ipcMain.handle('editor:save',(event,item,scope)=>{
    if (notice || !isWindowFrame(event,popup) || !item) return false;
    if (initial.shortcut) {
      if (item.id!==initial.shortcut.item.id || !initial.groups.some(g=>g.id===scope)) return false;
      return commit(item,scope,false,initial.shortcut,'favorite-save');
    }
    const target = scope==='series' && initial.series ? initial.series : initial.event;
    if (target?.seriesId && !target.outlook && scope!=='occurrence') return false;
    if (item.id!==target?.id || item.seriesId!==target?.seriesId ||
        item.occurrenceDate!==target?.occurrenceDate || !!item.outlook!==!!target?.outlook) return false;
    return commit(item,scope,false,initial.series || target);
  });
  ipcMain.handle('editor:delete',(event,scope)=>{
    if (!isWindowFrame(event,popup) || !initial.event) return false;
    return removeEvent(initial,scope,popup);
  });
  ipcMain.on('editor:result',(event,ok)=>{
    if (!isWindowFrame(event,main()) || !pending) return;
    pending(ok === true);
    pending = null;
  });
  ipcMain.on('editor:categories',(event,categories,autoEnabled)=>{
    if (isWindowFrame(event,popup) && !initial.shortcut && Array.isArray(categories)) send({type:'widget-categories',categories,autoEnabled:typeof autoEnabled==='boolean' ? autoEnabled : undefined});
  });
  ipcMain.on('editor:page',(event,id)=>{
    if (!isWindowFrame(event,popup) || !initial.pages?.some(page=>page.id===id)) return;
    showMainWindow();
    send({type:'widget-page',id});
  });
  return appearance=>{
    for (const [win,data] of [[popup,initial],[notice?.win,notice?.data]]) {
      if (!data || !win || win.isDestroyed()) continue;
      Object.assign(data,appearance);
      win.webContents.send('editor:theme',appearance);
    }
  };
}

module.exports = {registerWidgetEditor,editorBounds};
