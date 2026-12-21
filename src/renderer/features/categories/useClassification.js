import { useMemo, useState } from 'react';
import { read, storage, saveCollection } from '../../shared/storage.js';
import { STORAGE_KEYS as keys } from '../../shared/storageKeys.mjs';
import { normalizeRule, classify, compileRules, cleanReferences, sourceOf, validRules } from './rules.mjs';

export default function useClassification(categories, local, setEvents, outlook) {
  const [rules,setRules]=useState(()=>read(keys.rules,[]).map(normalizeRule));
  const [enabled,setEnabled]=useState(()=>read(keys.rulesEnabled,false));
  const compiled=useMemo(()=>enabled ? compileRules(rules) : [],[enabled,rules]);
  const valid=useMemo(()=>new Set(categories.map(c=>c.id)),[categories]);
  const ids=useMemo(()=>new Set(rules.map(r=>r.id)),[rules]);

  function toggle(value) {
    storage.setItem(keys.rulesEnabled,String(value));
    setEnabled(value);
  }

  function write(groups, assignments=[]) {
    if (storage.writeClassification) storage.writeClassification(groups,assignments);
    else for (const [key,items] of Object.entries(groups)) saveCollection(key,items);
    if (groups[keys.events]) setEvents(groups[keys.events]);
    if (groups[keys.rules]) setRules(groups[keys.rules]);
    if (outlook.connected && (groups[keys.rules] || assignments.length)) outlook.refresh();
  }

  function save(next, nextCategories) {
    const cats=nextCategories || categories;
    if (!validRules(next,cats)) throw Error('Invalid rule');
    const groups={[keys.rules]:next};
    if (nextCategories) groups[keys.categories]=cats;
    if (nextCategories || rules.some(r=>!next.some(n=>n.id===r.id))) {
      const colors=new Set(cats.map(c=>c.id)), refs=new Set(next.map(r=>r.id));
      groups[keys.events]=local.map(e=>cleanReferences(e,colors,refs));
    }
    write(groups);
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
  return {rules,enabled,categories,toggle,save,preview,apply,prepare,
    clean:e=>cleanReferences(e,valid,ids),
    saveCategories:(cats,next=rules)=>save(next.filter(r=>cats.some(c=>c.id===r.categoryId)),cats)};
}
