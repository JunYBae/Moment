// Synthetic data, separate from the Electron end-to-end timings.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openRecords } from '../src/electron/records.cjs';
import { recordStorage } from '../src/renderer/shared/records.mjs';
import { STORAGE_KEYS as keys } from '../src/renderer/shared/storageKeys.mjs';
import { compileRules, classify } from '../src/renderer/features/categories/rules.mjs';

function median(fn, trials=5) {
  const samples=[];
  for(let i=-1;i<trials;i++) {
    const start=performance.now();
    fn(i);
    if(i>=0) samples.push(performance.now()-start);
  }
  return samples.sort((a,b)=>a-b)[Math.floor(trials/2)];
}
const categories=[{id:'violet',name:'기본',color:'#9988aa'},{id:'work',name:'업무',color:'#335599'}];
console.log('Node',process.version);
for(const count of [10,100,500]) {
  const rules=Array.from({length:count},(_,i)=>({id:'r'+i,name:'규칙 '+i,categoryId:'work',
    field:'title',targets:['local','todo'],operator:'contains',matchMode:'any',caseSensitive:false,enabled:true,
    keywords:['[team-'+i+']','[팀-'+i+']'],excludeKeywords:['취소']}));
  const compiled=compileRules(rules);
  const entries=Array.from({length:1000},(_,i)=>({
    entryId:'e'+i,title:'주간 회의 '+i+' [TEAM-'+count+']',date:'2026-01-05',endDate:'2026-01-05',allDay:true
  }));
  for(const [mode,key] of [['first',0],['last',count-1],['miss',count]]) {
    const items=entries.map(e=>({...e,title:e.title.replace(String(count)+']',key+']')}));
    let hits=0;
    const ms=median(()=>{
      hits=0;
      for(const e of items) if(classify(e,compiled).color==='work') hits++;
    });
    assert.equal(hits,mode==='miss'?0:items.length);
    console.log(count,mode,'ms per 1000',ms.toFixed(3));
  }
  if(count===10) for(const size of [1000,10000]) {
    const dir=mkdtempSync(join(tmpdir(),'moment-bulk-'));
    const db=openRecords(dir);
    try {
      const store=recordStorage(db);
      const events=Array.from({length:size},(_,i)=>({id:'e'+i,title:'주간 회의 '+i,date:i%2?'2026-01-05':null,
        allDay:true,done:i%7===0,color:'violet',categorySource:i%5===4?'manual':i%5===3?'auto':'default'}));
      const updated=events.map((e,i)=>[0,1,3].includes(i%5)?{...e,color:'work',categorySource:'auto',categoryRuleId:'r0'}:e);
      const data={[keys.categories]:JSON.stringify(categories),[keys.rules]:JSON.stringify(rules),[keys.events]:JSON.stringify(events)};
      store.replace(data,JSON.stringify(data));
      const samples=[];
      for(let i=-1;i<5;i++){
        const start=performance.now();
        store.writeClassification({[keys.events]:updated},[]);
        if(i>=0) samples.push(performance.now()-start);
        store.writeClassification({[keys.events]:events},[]);
      }
      console.log(size,'write 60% ms',samples.sort((a,b)=>a-b)[2].toFixed(2));
    } finally {
      db.close();
      rmSync(dir,{recursive:true,force:true});
    }
  }
  for(const enabled of [false,true]) {
    const dir=mkdtempSync(join(tmpdir(),'moment-rules-'));
    const db=openRecords(dir);
    try {
      const store=recordStorage(db);
      const data={[keys.categories]:JSON.stringify(categories),[keys.rules]:JSON.stringify(rules),[keys.rulesEnabled]:String(enabled)};
      store.replace(data,JSON.stringify(data));
      const items=entries.map((e,i)=>({...e,title:i%2?e.title:e.title.replace(String(count)+']',(count-1)+']')}));
      const snapshot={store:'sample',folder:'test',account:'example',name:'calendar',entries:items};
      let result;
      const sync=()=>{result=db.syncOutlook(snapshot).events;};
      const initial=[];
      for(let i=-1;i<5;i++) {
        db.disconnectOutlook();
        const start=performance.now();
        sync();
        if(i>=0) initial.push(performance.now()-start);
        assert.equal(result.length,1000);
        assert.equal(result.filter(e=>e.color==='work').length,enabled?500:0);
      }
      const repeat=median(sync);
      assert.equal(result.filter(e=>e.color==='work').length,enabled?500:0);
      console.log(count,'Outlook enabled',enabled,'initial/repeat ms',initial.sort((a,b)=>a-b)[2].toFixed(2),repeat.toFixed(2));
    } finally {
      db.close();
      rmSync(dir,{recursive:true,force:true});
    }
  }
}
