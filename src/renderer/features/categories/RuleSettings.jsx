import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { t } from '../../shared/i18n.mjs';
import Icon from '../../components/Icon.jsx';
import { ask } from '../../components/NoticeDialog.jsx';
import CategoryMark from './CategoryMark.jsx';
import { moveCategory, ruleDestination, rulePosition } from './order.mjs';
import { targets, fields, operators, validRules } from './rules.mjs';
import '../../styles/category-rules.css';

const labels={local:'일정',todo:'TODO',title:'제목',note:'메모',
  contains:'포함',equals:'정확히 일치',starts_with:'시작 문자',ends_with:'끝 문자'};
const split=text=>[...new Set(text.split(/[,，、\n]/).map(word=>word.trim()).filter(Boolean))];

function Modal({title,close,children}){
  const ref=useRef(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="rule-modal" aria-label={title} onCancel={close}
    onKeyDown={e=>e.stopPropagation()} onMouseDown={e=>e.stopPropagation()}>
    <div className="rule-line"><h3>{title}</h3><button type="button" className="rule-action" aria-label={t('닫기')} onClick={close}>×</button></div>
    {children}
  </dialog>;
}

export function newRule(categoryId) {
  return {id:crypto.randomUUID(),name:'',categoryId,enabled:true,targets,field:'title',
    operator:'contains',matchMode:'any',keywords:[],excludeKeywords:[],caseSensitive:false};
}

export function withRule(rules,item) {
  const updatedAt=new Date().toISOString();
  const next={...item,createdAt:item.createdAt||updatedAt,updatedAt};
  return rules.some(r=>r.id===item.id) ? rules.map(r=>r.id===item.id?next:r) : [...rules,next];
}

function confirmRuleDeletion(rule) {
  return ask({title:t('규칙을 삭제할까요?'),subject:rule.name,icon:'trash',
    detail:t('이미 분류된 일정은 유지됩니다.'),danger:true,accept:t('삭제')});
}

export function RuleEditor({rule,categories,close,save,remove,locked=false}){
  async function deleteRule() {
    if (!await confirmRuleDeletion(rule)) return;
    if (remove(rule.id)) close();
    else fail(t('저장하지 못했어요.'));
  }
  const [draft,set]=useState({...rule,words:rule.keywords.join(', '),exclusions:rule.excludeKeywords.join(', ')});
  const [error,fail]=useState('');
  const change=(key,value)=>set(old=>({...old,[key]:value}));
  const input=key=>({value:draft[key],onChange:e=>change(key,e.target.value)});
  function submit(e){
    e.preventDefault();
    const {words,exclusions,...item}=draft;
    const next={...item,name:item.name.trim(),keywords:split(words),excludeKeywords:split(exclusions)};
    if(!validRules([next],categories)) return fail(t('이름, 대상, 키워드와 카테고리를 확인하세요.'));
    if(save(next)) close();
    else fail(t('저장하지 못했어요.'));
  }
  return <Modal title={remove?t('규칙 수정'):t('새 분류 규칙')} close={close}>
    <form onSubmit={submit} className="rule-form">
      <div className="rule-cols">
        <label>{t('규칙 이름')}<input autoFocus required maxLength={80} {...input('name')}/></label>
        <label>{t('카테고리')}<select disabled={locked} {...input('categoryId')}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <fieldset><legend>{t('적용 대상')}</legend>
        {targets.map(id=>{
          const active=draft.targets.includes(id);
          return <button type="button" key={id} className="rule-target" aria-pressed={active}
            onClick={()=>change('targets',active?draft.targets.filter(v=>v!==id):[...draft.targets,id])}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <rect x="3" y={id==='local'?5:3} width="18" height={id==='local'?16:18} rx="4"/>
              <path d={id==='local'?'M8 3v4m8-4v4M3 10h18':'m7.5 12 3 3 6-6'}/>
            </svg>
            {t(labels[id])}
            <svg aria-hidden="true" viewBox="0 0 20 20" className="rule-target-check">
              <circle cx="10" cy="10" r="8.5"/>{active&&<path d="m6 10 3 3 5-6"/>}
            </svg>
          </button>;
        })}
      </fieldset>
      <div className="rule-cols">
        <label>{t('검색 항목')}<select {...input('field')}>{fields.map(id=><option key={id} value={id}>{t(labels[id])}</option>)}</select></label>
        <label>{t('비교 방식')}<select {...input('operator')}>{operators.map(id=><option key={id} value={id}>{t(labels[id])}</option>)}</select></label>
      </div>
      <label>{t('키워드')}<input required placeholder={t('쉼표로 구분하세요')} {...input('words')}/></label>
      <div className="rule-cols">
        <select aria-label={t('일치 조건')} {...input('matchMode')}><option value="any">{t('하나 이상 일치')}</option><option value="all">{t('모두 일치')}</option></select>
        <button type="button" className="rule-case" role="switch" aria-checked={draft.caseSensitive}
          onClick={()=>change('caseSensitive',!draft.caseSensitive)}>
          <span aria-hidden="true">Aa</span>{t('대소문자 구분')}<i aria-hidden="true"/>
        </button>
      </div>
      <label>{t('제외 키워드')}<input placeholder={t('쉼표로 구분하세요')} aria-describedby="rule-exclusion-hint" {...input('exclusions')}/>
        <small id="rule-exclusion-hint">{t('쉼표로 구분하세요. 하나라도 포함되면 이 규칙을 건너뜁니다.')}</small>
      </label>
      {error && <span role="alert">{error}</span>}
      <footer>
        {remove && <button type="button" className="delete-button" onClick={deleteRule}>
          <Icon name="trash" size={16}/>{t('삭제')}
        </button>}
        <button type="button" className="rule-action" onClick={close}>{t('취소')}</button>
        <button className="primary-button" type="submit">{t('저장')}</button></footer>
    </form>
  </Modal>;
}

export function RulePreview({model,close}){
  const [all,setAll]=useState(false);
  const [error,fail]=useState(false);
  const changes=model.preview(all);
  const counts=new Map();
  for(const e of changes) counts.set(e.color,(counts.get(e.color)||0)+1);
  return <Modal title={t('기존 일정에 적용')} close={close}>
    <div className="rule-form rule-preview">
      <p>{all?t('미지정 일정과 자동 분류된 일정을 확인합니다. 수동 지정은 유지합니다.'):t('미지정 일정만 분류합니다. 직접 지정한 일정은 그대로 유지합니다.')}</p>
      <button type="button" className="rule-case rule-include" role="switch" aria-checked={all}
        onClick={()=>{setAll(!all);fail(false);}}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 10a8 8 0 0 0-13-4L4 9m0-5v5h5M4 14a8 8 0 0 0 13 4l3-3m0 5v-5h-5"/>
        </svg>
        {t('이미 자동 분류된 일정도 포함')}<i aria-hidden="true"/>
      </button>
      {model.categories.filter(c=>counts.has(c.id)).map(c=><div key={c.id} className="rule-line"><span><CategoryMark category={c}/> {c.name}</span><b>{counts.get(c.id)}</b></div>)}
      <p>{t('반복 일정은 한 건으로 계산하며 일치하지 않는 일정은 유지합니다.')}</p>
      {error && <span role="alert">{t('저장하지 못했어요.')}</span>}
      <footer><button className="rule-action" onClick={close}>{t('취소')}</button>
        <button className="primary-button" aria-live="polite" disabled={!changes.length || !model.enabled}
          onClick={()=>{try{model.apply(changes);close();}catch{fail(true);}}}>{t('{}건 적용',changes.length)}</button></footer>
    </div>
  </Modal>;
}

export default function RuleSettings({model,busy}){
  const {rules,enabled,categories}=model;
  const [draft,edit]=useState(null);
  const [error,fail]=useState(false);
  const [drag,setDrag]=useState(null);
  const list=useRef(null);
  const move=useRef(null);
  useLayoutEffect(()=>{
    const pending=move.current;
    if(!pending) return;
    move.current=null;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const row of list.current.children){
      const offset=pending.tops?.get(row) - row.offsetTop;
      if(offset && !reduced) row.animate([{transform:'translateY('+offset+'px)'},{transform:'none'}],{duration:190,easing:'ease-out'});
      if(row.dataset.rule===pending.id){
        row.animate([{borderColor:'var(--plan-accent)',backgroundColor:'color-mix(in srgb,var(--plan-accent) 18%,transparent)'},{}],{duration:950});
      }
    }
  },[rules]);

  function start(e,index) {
    // Keep the native drag image small so it cannot cover the destination badge.
    const grip=e.currentTarget.querySelector('.rule-grip');
    e.dataTransfer.setDragImage(grip,0,0);
    e.dataTransfer.effectAllowed='move';
    e.dataTransfer.setData('text/plain',rules[index].id);
    const slots=Array.from(list.current.children,row=>{
      row.getAnimations().forEach(animation=>animation.cancel());
      return {top:row.offsetTop,height:row.offsetHeight};
    });
    setDrag({from:index,to:index,slots,rules});
  }
  function over(e) {
    if(!drag || busy || rules!==drag.rules) return;
    e.preventDefault();
    e.dataTransfer.dropEffect='move';
    const to=ruleDestination(drag.slots,drag.from,e.clientY-list.current.getBoundingClientRect().top);
    if(to!==drag.to) setDrag({...drag,to});
  }
  function drop(e) {
    e.preventDefault();
    if(drag && !busy && rules===drag.rules) reorder(rules[drag.from].id,rules[drag.to].id);
    setDrag(null);
  }
  function attempt(action){
    try{action();fail(false);return true;}catch{fail(true);return false;}
  }
  const persist=next=>attempt(()=>model.save(next));
  const replace=item=>persist(rules.map(r=>r.id===item.id?item:r));
  function reorder(from,to) {
    if(!from || !to || from===to || busy) return;
    const tops=drag ? null : new Map(Array.from(list.current.children,row=>[row,row.offsetTop]));
    if(persist(moveCategory(rules,from,to))) move.current={id:from,tops};
  }
  const save=item=>persist(withRule(rules,item));
  const remove=id=>persist(rules.filter(rule=>rule.id!==id));
  return <section className="settings-section rule-settings">
    <div className="rule-line"><h3>{t('자동 분류')}</h3>
      <button className="all-day-toggle" role="switch" aria-label={t('자동 분류')} disabled={busy} aria-checked={enabled}
        onClick={()=>attempt(()=>model.toggle(!enabled))}><span/></button></div>
    <p>{t('일정과 TODO의 카테고리를 위에서부터 처음 일치하는 규칙에 따라 자동 분류합니다. 연동된 Outlook 일정에도 일정 규칙이 적용됩니다. 직접 선택한 카테고리는 유지됩니다.')}</p>
    <div className="rule-line"><strong>{t('분류 규칙')} · {rules.length}</strong>
      <button className="rule-action rule-add" disabled={busy} onClick={()=>edit(newRule((categories.find(c=>c.id!=='violet')||categories[0]).id))}>{t('+ 규칙 추가')}</button></div>
    {!rules.length && <div className="rule-empty">{t('키워드와 카테고리를 연결해 첫 규칙을 만들어 보세요.')}</div>}
    <div ref={list} className={drag?'rule-list sorting':'rule-list'} onDragOver={over} onDrop={drop}>
    {rules.map((rule,index)=>{
      const category=categories.find(c=>c.id===rule.categoryId);
      if(!category) return null;
      const position=drag && drag.rules===rules ? rulePosition(drag.slots,drag.from,drag.to,index) : null;
      const moving=position && drag.from===index;
      return <div key={rule.id} data-rule={rule.id} className={moving?'rule-row moving':'rule-row'} draggable={!busy}
        style={position ? {transform:'translateY('+position.shift+'px)'} : undefined}
        onDragStart={e=>start(e,index)} onDragEnd={()=>setDrag(null)}>
        <span className="rule-grip">⠿ {position?.rank ?? index+1}</span>
        {moving && <span className="rule-drop-badge">{t('우선순위 {}',position.rank)}</span>}
        <button className="rule-info" disabled={busy} onClick={()=>edit(rule)} title={t('규칙 수정')}>
          <strong>{rule.name}</strong><small>{t(labels[rule.field])} · {rule.keywords.join(', ')}</small>
          <small><CategoryMark category={category}/> {category.name}</small>
        </button>
        <button className="all-day-toggle" disabled={busy} role="switch" aria-label={rule.name} aria-checked={rule.enabled}
          onClick={()=>replace({...rule,enabled:!rule.enabled,updatedAt:new Date().toISOString()})}><span/></button>
        <div className="rule-tools">
          <button disabled={busy||!index} aria-label={t('위로')} onClick={()=>reorder(rule.id,rules[index-1]?.id)}>↑</button>
          <button disabled={busy||index===rules.length-1} aria-label={t('아래로')} onClick={()=>reorder(rule.id,rules[index+1]?.id)}>↓</button>
          <button disabled={busy} onClick={()=>edit({...rule,id:crypto.randomUUID(),createdAt:null,name:rule.name+' (2)'})}>{t('복제')}</button>
          <button disabled={busy} onClick={async()=>{if(await confirmRuleDeletion(rule)) remove(rule.id);}}>{t('삭제')}</button>
        </div>
      </div>;
    })}
    </div>
    {error && <div role="alert">{t('저장하지 못했어요.')}</div>}
    <button className="rule-action rule-apply" disabled={busy||!enabled||!rules.some(r=>r.enabled)} onClick={()=>model.showPreview(true)}>{t('기존 일정에 적용')}</button>
    {draft && <RuleEditor rule={draft} categories={categories} close={()=>edit(null)} save={save}
      remove={rules.some(rule=>rule.id===draft.id) ? remove : undefined}/>}
  </section>;
}
