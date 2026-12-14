import {useEffect,useState,useRef} from 'react';
import {searchPages,pageTitle} from '../notion/notionPages.mjs';
import {expandEvents} from '../events/recurrence.mjs';
export default function Finder({quick,events,pages,openPage,openEvent,save,close}) {
  const [text,setText]=useState('');
  const ref=useRef(null);
  useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close()},[]);
  const query=text.trim().toLowerCase();
  const found=[];
  if(!quick&&query){
    for(const e of events){
      const items=[e,...(e.recurrence?expandEvents([e],Object.keys(e.exceptions||{})).filter(i=>e.exceptions?.[i.occurrenceDate]&&!e.exceptions[i.occurrenceDate].deleted&&(i.title!==e.title||i.note!==e.note||i.date===null)):[])];
      for(const item of items) if(query.split(/\s+/).every(t=>[item.title,item.note,item.link,item.date,item.due].join(' ').toLowerCase().includes(t))) found.push({key:'e'+item.id,title:item.title,label:(item.date||'TODO')+(item.recurrence?' · 반복':''),run:()=>openEvent(item)});
    }
    for(const page of searchPages(pages,query)) found.push({key:'p'+page.id,title:pageTitle(page),label:'문서',run:()=>openPage(page.id)});
  }
  return <dialog ref={ref} className="finder" onCancel={close} aria-label={quick?'빠른 추가':'통합 검색'}>
    <form onSubmit={e=>{e.preventDefault();if(!query)return;if(quick)save(text.trim());else if(found.length)found[0].run();else return;close()}}>
      <input autoFocus aria-label={quick?'새 할 일':'검색어'} placeholder={quick?'TODO에 추가할 할 일':'일정, 메모, 문서 검색'} value={text} onChange={e=>setText(e.target.value)}/>
      <button className="moment-chip">{quick?'추가':'열기'}</button><button type="button" className="moment-chip" onClick={close}>닫기</button>
    </form>
    <small>{quick?'Enter로 TODO에 저장':query?'검색 결과 '+found.length+'개':'전체 기간 · TODO · 문서 본문'}</small>
    {found.map(i=><button className="result" key={i.key} onClick={()=>{i.run();close()}}><span>{i.title}</span><small>{i.label}</small></button>)}
  </dialog>;
}
