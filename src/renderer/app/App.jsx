import Shortcuts,{useShortcuts} from '../features/shortcuts/Shortcuts.jsx';
import { t, getLanguage, setLanguage } from '../shared/i18n.mjs';
import { useEffect, useMemo, useState } from 'react';
import {useRef} from 'react';
import Finder from '../features/layout/Finder.jsx';
import {indexedChecks} from '../features/notion/notionPages.mjs';
import {checklist,checklistTasks,syncChecks} from '../features/notion/links.mjs';
import useNotionWorkspace from '../features/notion/useNotionWorkspace.js';
import {expandEvents} from '../features/events/recurrence.mjs';
import Home from '../features/home/Home.jsx';
import Notion from '../features/notion/Notion.jsx';
import Navigation from '../features/layout/Navigation.jsx';
import Sidebar from '../features/layout/Sidebar.jsx';
import CalendarPanel from '../features/calendar/CalendarPanel.jsx';
import useCalendarWorkspace from '../features/calendar/useCalendarWorkspace.js';
import EventDialog from '../features/events/EventDialog.jsx';
import useEvents from '../features/events/useEvents.js';
import { RulePreview } from '../features/categories/RuleSettings.jsx';
import CategoryManager from '../features/categories/CategoryManager.jsx';
import SettingsDialog from '../features/settings/SettingsDialog.jsx';
import useTheme from '../features/settings/useTheme.js';
import { resolveTheme } from '../features/settings/themes.mjs';
import useSnoozeMinutes from '../features/settings/useSnoozeMinutes.js';
import useDesktopWidget from '../features/settings/useDesktopWidget.js';
import { DEFAULT_CATEGORIES } from '../features/categories/defaults.js';
import { read, saveCollection } from '../shared/storage.js';
import { STORAGE_KEYS } from '../shared/storageKeys.mjs';

export default function App() {
  const [language,updateLanguage] = useState(getLanguage);
  function changeLanguage(code) {
    setLanguage(code);
    updateLanguage(code);
  }
  useEffect(()=>{
    document.title = t('Moment');
    window.moment?.syncLanguage?.(language);
  },[language]);
  const { theme, palette, setTheme, accent, setAccent } = useTheme();
  const { position, setPosition, snoozeMinutes, setSnoozeMinutes, sound, setSound, volume, setVolume } = useSnoozeMinutes();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [categories, setCategories] = useState(() => {
    const stored = read(STORAGE_KEYS.categories, null);
    return Array.isArray(stored) && stored.some((item) => item.id === 'violet') ? stored : DEFAULT_CATEGORIES;
  });
  const [managingCategories, setManagingCategories] = useState(false);
  const [highlightedCategory, setHighlightedCategory] = useState(null);
  const shortcuts=useShortcuts();
  const [page, setPage] = useState('calendar');
  const [dialog, setDialog] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const { classification, outlook, events, setEvents, saveEvent, saveWidgetEvent, deleteEvent, toggleEvent, undo, restore, setUndo, saveError } = useEvents({ setDialog, categories, now });
  const [categoryError,setCategoryError]=useState(false);
  useEffect(() => {try{saveCollection(STORAGE_KEYS.categories, categories);setCategoryError(false)}catch{setCategoryError(true)}}, [categories]);
  const widget = useDesktopWidget(events, categories, palette, shortcuts.favorites);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const calendar = useCalendarWorkspace({ categories, prepare:classification.prepare, events, now, page, setEvents, setDialog });
  const workspace=useNotionWorkspace();
  const [request,setRequest]=useState(null);
  const [finder,setFinder]=useState('');
  const [toast,setToast]=useState('');
  const previous=useRef(events);
  const linkedPages=useMemo(()=>new Map(workspace.pages.map(p=>[p.id,p])),[workspace.pages]);
  function openPage(id){setDialog(null);setPage('notion');setRequest({id})}
  function sendChecks(page, ids) {
    const tasks = checklistTasks(page, ids, events);
    if (!tasks.length) return;
    setEvents(current => {
      const linked = new Set(current.filter(e=>e.pageId===page.id).map(e=>e.blockId));
      return current.concat(tasks.filter(task=>!linked.has(task.blockId)).map(task=>classification.prepare(task)));
    });
    setToast(tasks.length===1 ? t("TODO에 추가했습니다") : t("{}개를 TODO에 추가했습니다",tasks.length));
  }
  function addTask(title,extra={}){
    saveEvent({title,date:null,start:null,end:null,color:'violet',done:false,...extra});
    setToast(t("TODO에 추가했습니다"));
  }
  const visibleUndo = (saveError || categoryError || workspace.saveFailed || toast) ? null : undo;
  useEffect(() => {
    if (!visibleUndo) return;
    const timer = setTimeout(() => setUndo(current => current === visibleUndo ? null : current), 5000);
    return () => clearTimeout(timer);
  }, [visibleUndo, setUndo]);
  useEffect(()=>{if(toast){const id=setTimeout(()=>setToast(''),2500);return ()=>clearTimeout(id)}},[toast]);
  useEffect(()=>{
    const linked=events.filter(e=>e.blockId&&e.pageId&&!e.recurrence);
    const edits=new Map(), toggles=new Map();
    const lists=new Map();
    for(const e of linked){
      const p=linkedPages.get(e.pageId);
      if(!p)continue;
      if(!lists.has(p.id))lists.set(p.id,indexedChecks(p) ?? new Map(checklist(p).map(item=>[item.id,item])));
      const b=lists.get(p.id).get(e.blockId);
      if(!b||b.done===Boolean(e.done))continue;
      const old=previous.current.find(i=>i.id===e.id);
      if(old&&old.done!==e.done){
        if(!edits.has(p.id))edits.set(p.id,new Map());
        edits.get(p.id).set(b.id,Boolean(e.done));
      }else toggles.set(e.id,b.done);
    }
    previous.current=events;
    if(edits.size) workspace.commit(pages=>pages.map(p=>edits.has(p.id)?{...p,blocks:syncChecks(p.blocks,edits.get(p.id))}:p));
    if(toggles.size)setEvents(items=>items.map(e=>toggles.has(e.id)?{...e,done:toggles.get(e.id)}:e));
  },[events,workspace.pages]);
  useEffect(()=>{
    function keys(e){
      if(dialog||settingsOpen||managingCategories||finder)return;
      if(e.ctrlKey && e.shiftKey && e.key.toLowerCase()==='f'){e.preventDefault();setFinder('search')}
    }
    window.addEventListener('keydown',keys);
    const unsubscribe=window.moment?.onAction?.(({type,date,id,targetId,after,layout,item,scope,remove,original,categories:nextCategories,autoEnabled})=>{
      if(type==='create'||type==='context'){
        const event = type==='context' ? expandEvents(events,[date]).find(e=>e.id===id) : undefined;
        if (type==='context' && !event) return;
        const series = event?.seriesId ? events.find(e=>e.id===event.seriesId) : undefined;
        window.moment.openWidgetEditor({autoEnabled:classification.enabled,date,event,series,categories,theme,accent,language:getLanguage(),sound:sound && volume>0,
          pages:workspace.pages.map(({id,title})=>({id,title}))});
      }else if(type==='favorite-move'){
        if (!outlook.restoring.current) shortcuts.reorderFavorite(id,targetId,after);
      }else if(type==='favorite-context' || type==='add-favorite'){
        const shortcut=shortcuts.favoriteDraft(type==='add-favorite' ? undefined : id);
        if (!shortcut) return;
        window.moment.openWidgetEditor({shortcut,groups:shortcuts.groups.map(({id,name})=>({id,name})),theme,accent,language:getLanguage()});
      }else if(type==='favorite-save'){
        window.moment.widgetSaveResult(!outlook.restoring.current && shortcuts.saveFavorite(original,item,scope,remove));
      }else if(type==='widget-save'){
        window.moment.widgetSaveResult(!outlook.restoring.current && saveWidgetEvent(item,scope,remove,original));
      }else if(type==='widget-categories'){
        saveCategories(nextCategories,undefined,autoEnabled);
      }else if(type==='widget-page'){
        openPage(id);
      }else if(type==='layout'){
        widget.setWidgetLayout(layout);
      }else if(type==='detail'&&!dialog&&!settingsOpen&&!managingCategories){
        const item=expandEvents(events,[date]).find(e=>e.id===id);
        if(item){setFinder('');setDialog(item)}
      }else if(type==='toggle'){
        const event=expandEvents(events,[date]).find(e=>e.id===id);
        if(event)toggleEvent(event);
      }else if(!dialog&&!settingsOpen&&!managingCategories) {
        if(type==='quick')setFinder('quick');
        if(type==='date'){calendar.showToday();calendar.panel.setAnchor(new Date(date+'T12:00:00'));calendar.panel.setView('1일');setPage('calendar')}
      }
    });
    return ()=>{window.removeEventListener('keydown',keys);unsubscribe?.()};
  });
  const colors = useMemo(() => new Map([...categories].reverse().map(({ id, color }) => [id, color])), [categories]);
  const colorFor = (id) => colors.get(id) || colors.get('violet');
  const isDimmed = (event) => highlightedCategory && (event.color || 'violet') !== highlightedCategory;
  const calendarActions = { colorFor, isDimmed, setDialog, toggleEvent };

  function saveCategories(next, rules, autoEnabled) {
    const visibleIds = new Set(next.filter(category=>!category.hidden).map(category=>category.id));
    try { classification.saveCategories(next, rules, autoEnabled); }
    catch { setCategoryError(true); return; }
    setHighlightedCategory((current) => visibleIds.has(current) ? current : null);
    setCategories(next);
    setManagingCategories(false);
  }

  return <div className="app-shell">
    <div className={`workspace ${page === 'calendar' ? '' : 'workspace-single'}`}>
      <Navigation widgetEnabled={widget.widgetEnabled} setWidgetEnabled={widget.setWidgetEnabled} setFinder={setFinder} page={page} setPage={setPage} categories={categories} setCategories={setCategories} highlightedCategory={highlightedCategory} setHighlightedCategory={setHighlightedCategory} setManagingCategories={setManagingCategories} onOpenSettings={() => setSettingsOpen(true)} />
      {page === 'shortcuts' && <Shortcuts model={shortcuts} />}
      {page === 'home' && <Home pages={workspace.pages} openPage={openPage} openEvent={setDialog} toggle={toggleEvent} add={()=>setFinder("quick")} events={events} now={now}
        onOpenToday={() => { calendar.showToday(); setPage('calendar'); }}
        onOpenInbox={() => { calendar.showInbox(); setPage('calendar'); }} />}
      {page === 'calendar' && <>
        <Sidebar onDelete={deleteEvent} {...calendar.sidebar} {...calendarActions} />
        <CalendarPanel {...calendar.panel} {...calendarActions} />
      </>}
      <Notion workspace={workspace} request={request} connections={{backup:()=>setSettingsOpen("backup"),events,open:setDialog,create:p=>setDialog({title:p.title,date:null,color:'violet',done:false,pageId:p.id}),send:sendChecks}} hidden={page !== 'notion'} mode={resolveTheme(theme).mode} />
    </div>
    {finder && <Finder shortcuts={shortcuts.items} openShortcut={shortcuts.open} key={finder} quick={finder==='quick'} events={events} pages={workspace.pages} openPage={openPage} openEvent={setDialog} save={addTask} close={()=>setFinder('')}/>}
    {(saveError||categoryError||workspace.saveFailed)?<div className="moment-toast" role="alert">{t("저장 실패 · 공간을 확인하세요")} <button onClick={()=>{setEvents(items=>[...items]);setCategories([...categories]);workspace.retry()}}>{t("다시 저장")}</button></div>
      :toast?<div role="status" className="moment-toast">{toast}</div>:visibleUndo&&<div className="moment-toast" role="status">{t("일정을 삭제했습니다")} <button onClick={restore}>{t("실행 취소")}</button><button onClick={()=>setUndo(null)}>{t("닫기")}</button></div>}
    {dialog && <EventDialog autoEnabled={classification.enabled} sound={sound && volume > 0} pages={workspace.pages} openPage={openPage} key={dialog.id || 'new'} initial={dialog} series={dialog.seriesId ? events.find((event) => event.id === dialog.seriesId) : null} categories={categories} managingCategories={managingCategories} onManageCategories={() => setManagingCategories(true)} onClose={() => setDialog(null)} onSave={saveEvent} onDelete={deleteEvent} />}
    {managingCategories && <CategoryManager classification={classification} categories={categories} addNew={managingCategories === 'add'} onClose={() => setManagingCategories(false)} onSave={saveCategories} />}
    {classification.previewOpen && <RulePreview model={classification} close={()=>classification.showPreview(false)} />}
    {settingsOpen && <SettingsDialog classification={classification} language={language} changeLanguage={changeLanguage} outlook={outlook} position={position} setPosition={setPosition} accent={accent} setAccent={setAccent} volume={volume} setVolume={setVolume} sound={sound} setSound={setSound} showBackup={settingsOpen==="backup"} unsaved={saveError||categoryError||workspace.saveFailed} theme={theme} setTheme={setTheme} snoozeMinutes={snoozeMinutes} setSnoozeMinutes={setSnoozeMinutes} {...widget} onClose={() => setSettingsOpen(false)} />}
  </div>;
}
