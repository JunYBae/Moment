import { useMemo, useState } from 'react';
import { ask } from '../../components/NoticeDialog.jsx';
import { t } from '../../shared/i18n.mjs';
import { read, storage, saveCollection } from '../../shared/storage.js';
import { STORAGE_KEYS as keys } from '../../shared/storageKeys.mjs';
import { normalizeRule, classify, compileRules, cleanReferences, sourceOf, validRules } from './rules.mjs';

export default function useClassification(categories, local, setEvents, outlook) {
  const [rules,setRules]=useState(()=>read(keys.rules,[]).map(normalizeRule));
  const [enabled,setEnabled]=useState(()=>read(keys.rulesEnabled,false));
  const compiled=useMemo(()=>enabled ? compileRules(rules) : [],[enabled,rules]);
  const valid=useMemo(()=>new Set(categories.map(c=>c.id)),[categories]);
  const ids=useMemo(()=>new Set(rules.map(r=>r.id)),[rules]);

  const [previewOpen,showPreview]=useState(false);

  async function offerExisting() {
    const eligible=item=>sourceOf(item)!=='manual';
    if (!local.some(eligible) && !outlook.events.some(eligible)) return;
    if (await ask({
      title:t('기존 일정에도 적용할까요?'),
      detail:t('켜진 규칙을 우선순위에 따라 적용합니다. 변경 건수를 먼저 확인할 수 있으며 직접 지정한 카테고리는 유지됩니다.'),
      cancel:t('나중에'), accept:t('미리보기'),
    })) showPreview(true);
  }

  function toggle(value) {
    storage.setItem(keys.rulesEnabled,String(value));
    setEnabled(value);
    if (value && rules.some(rule=>rule.enabled)) offerExisting();
  }

  function write(groups, assignments=[], nextEnabled) {
    if (storage.writeClassification) storage.writeClassification(groups,assignments,nextEnabled);
    else {
      for (const [key,items] of Object.entries(groups)) saveCollection(key,items);
      if (nextEnabled!==undefined) storage.setItem(keys.rulesEnabled,String(nextEnabled));
    }
    if (nextEnabled!==undefined) setEnabled(nextEnabled);
    if (groups[keys.events]) setEvents(groups[keys.events]);
    if (groups[keys.rules]) setRules(groups[keys.rules]);
    if (outlook.connected && (groups[keys.rules] || assignments.length)) outlook.refresh();
  }

  function save(next, nextCategories, nextEnabled=enabled) {
    const cats=nextCategories || categories;
    if (!validRules(next,cats)) throw Error('Invalid rule');
    const groups={[keys.rules]:next};
    if (nextCategories) groups[keys.categories]=cats;
    if (nextCategories || rules.some(r=>!next.some(n=>n.id===r.id))) {
      const colors=new Set(cats.map(c=>c.id)), refs=new Set(next.map(r=>r.id));
      groups[keys.events]=local.map(e=>cleanReferences(e,colors,refs));
    }
    write(groups,[],nextEnabled===enabled ? undefined : nextEnabled);
    // Category-only edits, reordering and removal reuse the original rule objects.
    if (nextEnabled) {
      const existing=new Set(enabled ? rules : []);
      if (next.some(rule=>rule.enabled && !existing.has(rule))) offerExisting();
    }
  }

  function prepare(item) {
    const {resetCategory,...event}=item;
    const previous=!event.id && !event.seriesId ? undefined : event.outlook ? outlook.events.find(e=>e.id===(event.seriesId||event.id)) :
      local.find(e=>e.id===(event.seriesId||event.id));
    if (event.seriesId && !event.outlook) {
      // A single occurrence inherits its series until explicitly overridden.
      if (resetCategory) return {...event,color:previous.color,categorySource:previous.categorySource,
        categoryRuleId:previous.categoryRuleId,inheritCategory:true};
      return resetCategory===false ? {...event,manualOverride:true} : event;
    }
    const cleaned=cleanReferences(event,valid,ids);
    if (event.outlook && previous) {
      const result=classify({...cleaned,title:previous.title,location:previous.location},compiled,previous,resetCategory);
      return {...event,color:result.color,categorySource:result.categorySource,categoryRuleId:result.categoryRuleId};
    }
    return classify(cleaned,compiled,previous,resetCategory);
  }

  function preview(includeAuto) {
    const changes=[];
    for(const item of [...local,...outlook.events]){
      const source=sourceOf(item);
      if(source==='manual' || (!includeAuto && source==='auto')) continue;
      const next=classify(item,compiled);
      if(next!==item && (item.color!==next.color || item.categoryRuleId!==next.categoryRuleId)) changes.push(next);
    }
    return changes;
  }

  function apply(changes) {
    const updates=new Map(changes.filter(e=>!e.outlook).map(e=>[e.id,e]));
    const assignments=changes.filter(e=>e.outlook).map(({id,color,categoryRuleId})=>({id,color,categoryRuleId}));
    write({[keys.events]:local.map(e=>updates.get(e.id)??e)},assignments);
  }
  return {rules,enabled,categories,toggle,save,preview,apply,prepare,previewOpen,showPreview,
    clean:e=>cleanReferences(e,valid,ids),
    saveCategories:(cats,next=rules,nextEnabled)=>save(next.filter(r=>cats.some(c=>c.id===r.categoryId)),cats,nextEnabled)};
}
