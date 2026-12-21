export const targets = ['local','todo'];
export const fields = ['title','note'];
export const operators = ['contains','equals','starts_with','ends_with'];
export const sourceOf = e => e.categorySource || (e.color && e.color !== 'violet' ? 'manual' : 'default');
export const targetOf = e => e.outlook || e.date ? 'local' : 'todo';

// Read early v3 rules without running removed location conditions against titles.
export function normalizeRule(rule) {
  if (!Array.isArray(rule?.targets)) return rule;
  let next=rule;
  if (rule.targets.includes('outlook')) {
    next={...rule,targets:[...new Set(rule.targets.map(t=>t==='outlook'?'local':t))]};
  }
  if (rule.field==='location') return {...next,field:'title',enabled:false};
  return next;
}

export function validRules(rules, categories) {
  const ids = new Set();
  const words = list => Array.isArray(list) && list.every(w=>typeof w==='string' && w.trim());
  return Array.isArray(rules) && rules.every(r=>{
    if (!r || typeof r.id!=='string' || !r.id || ids.has(r.id)) return false;
    ids.add(r.id);
    return typeof r.name==='string' && r.name.trim() && categories.some(c=>c.id===r.categoryId)
      && typeof r.enabled==='boolean' && typeof r.caseSensitive==='boolean'
      && fields.includes(r.field) && operators.includes(r.operator) && ['any','all'].includes(r.matchMode)
      && Array.isArray(r.targets) && r.targets.length && r.targets.every(v=>targets.includes(v))
      && words(r.keywords) && r.keywords.length && words(r.excludeKeywords);
  });
}

// Array order is the priority. Compile once per change, never during calendar rendering.
export function compileRules(rules) {
  return rules.map(normalizeRule).filter(r=>r.enabled).map(r=>{
    const normalize = text => {
      const value=String(text ?? '').trim().normalize('NFC');
      return r.caseSensitive ? value : value.toLowerCase();
    };
    const keywords=r.keywords.map(normalize);
    const excluded=r.excludeKeywords.map(normalize);
    return {rule:r, matches(event) {
      if (!r.targets.includes(targetOf(event))) return false;
      const text=normalize(event[r.field]);
      if (!text || excluded.some(word=>text.includes(word))) return false;
      const matches=word=>r.operator==='equals' ? text===word : r.operator==='starts_with' ? text.startsWith(word)
        : r.operator==='ends_with' ? text.endsWith(word) : text.includes(word);
      return r.matchMode==='all' ? keywords.every(matches) : keywords.some(matches);
    }};
  });
}

export function classify(event, compiled, previous, reset=false) {
  if (!reset && (sourceOf(event)==='manual' || (previous && sourceOf(previous)==='manual'))) return event;
  if (!reset && !compiled.length) return event;
  if (!reset && previous && !compiled.some(({rule})=>rule.targets.includes(targetOf(event)) &&
    (targetOf(previous)!==targetOf(event) || (previous[rule.field]??'')!==(event[rule.field]??'')))) return event;
  const match=compiled.find(entry=>entry.matches(event))?.rule;
  if (match) return {...event,color:match.categoryId,categorySource:'auto',categoryRuleId:match.id};
  if (!reset) return event;
  return {...event,color:'violet',categorySource:'default',categoryRuleId:null};
}

export function cleanCategory(event, valid, ids) {
  if (event.color && !valid.has(event.color)) return {...event,color:'violet',categorySource:'default',categoryRuleId:null};
  if (event.categoryRuleId && !ids.has(event.categoryRuleId)) return {...event,categoryRuleId:null};
  return event;
}

export function cleanReferences(event, valid, ids) {
  let next=cleanCategory(event,valid,ids);
  for(const [date,patch] of Object.entries(event.exceptions||{})){
    const value=cleanCategory(patch,valid,ids);
    if(value!==patch) next={...next,exceptions:{...next.exceptions,[date]:value}};
  }
  return next;
}
