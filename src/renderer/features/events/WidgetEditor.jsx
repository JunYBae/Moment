import { t } from '../../shared/i18n.mjs';
import { notify } from '../../components/NoticeDialog.jsx';
import {useLayoutEffect, useRef, useState} from 'react';
import EventDialog from './EventDialog.jsx';
import CategoryManager from '../categories/CategoryManager.jsx';
import {resolveTheme} from '../settings/themes.mjs';
import {accentColors} from '../settings/preferences.mjs';

const bridge = window.widgetEditor;
const initial = {title:'',date:null,start:null,end:null,done:false,color:'violet'};

export function applyWidgetTheme(data) {
  const root = document.documentElement;
  const theme = resolveTheme(data.theme);
  root.dataset.theme = theme.mode;
  root.dataset.palette = theme.id;
  const colors = accentColors(data.accent,theme.mode);
  root.toggleAttribute('data-custom-accent',Boolean(colors));
  for (const [key,value] of Object.entries(colors || {})) root.style.setProperty('--accent-'+key,value);
}

export default function WidgetEditor({data}) {
  const [categories,setCategories] = useState(data.categories);
  const [managing,setManaging] = useState(false);
  const saving = useRef(false);
  useLayoutEffect(()=>{
    applyWidgetTheme(data);
    document.title = data.event ? t("할 일 수정") : t("새 할 일");
    document.body.classList.add('widget-editor');
    const observer = new ResizeObserver(([entry])=>bridge.resize(entry.borderBoxSize[0].blockSize + 2));
    observer.observe(document.querySelector('.task-dialog form'));
    return ()=>observer.disconnect();
  },[]);

  async function save(item,scope) {
    if (saving.current) return;
    saving.current = true;
    try {
      if (await bridge.save(item,scope)) return window.close();
    } catch { /* Leave the draft available for retry. */ }
    saving.current = false;
    notify(t("저장하지 못했습니다. 일정이 변경됐거나 저장에 실패했습니다. 현재 일정을 확인해 주세요."));
  }

  return <>
    <EventDialog autoEnabled={data.autoEnabled} initial={data.event ?? initial} series={data.series} defaultDate={data.date} sound={data.sound} pages={data.pages}
      categories={categories} managingCategories={managing} onManageCategories={()=>setManaging(true)}
      onClose={()=>window.close()} onSave={save}
      onDelete={async (_,scope)=>{if(await bridge.remove(scope)) window.close();}}
      openPage={id=>{bridge.page(id);window.close();}} />
    {managing && <CategoryManager categories={categories} onClose={()=>setManaging(false)}
      onSave={next=>{bridge.categories(next);setCategories(next);setManaging(false);}} />}
  </>;
}
