import test from 'node:test';
import assert from 'node:assert/strict';
import {checklistTasks, syncChecks, checklist} from '../../../../src/renderer/features/notion/links.mjs';
import {validEvents} from '../../../../src/renderer/features/settings/backup.mjs';

test('batch checklist uses page and block IDs, including nested and completed items',()=>{
  const page={id:'p',blocks:[
    {id:'a',type:'todo',text:'같은 제목',checked:false},
    {id:'box',type:'workspaceCallout',children:[
      {id:'b',type:'checkListItem',props:{checked:true},content:[{type:'text',text:'같은 제목'}]},
      {id:'empty',type:'todo',text:'   '},
      {id:'linked',type:'todo',text:'일정 연결됨'},
    ]},
  ]};
  const events=[{pageId:'p',blockId:'linked'},{pageId:'other',blockId:'a'}];
  const ids=['b','empty','missing','linked','a','a'];
  const tasks=checklistTasks(page,ids,events);
  assert.ok(validEvents(tasks));
  assert.deepEqual(tasks.map(t=>[t.blockId,t.title,t.done,t.date]),[
    ['a','같은 제목',false,null],['b','같은 제목',true,null],
  ]);
  assert.deepEqual(checklistTasks(page,ids,[...events,...tasks]),[]);
  const blocks=syncChecks(page.blocks,new Map([['b',false]]));
  assert.equal(checklist({blocks})[1].done,false);
  assert.equal(checklist(page)[1].done,true);
});

test('100 checklist items send once in document order even when selected in reverse',()=>{
  const blocks=Array.from({length:100},(_,i)=>({id:String(i),type:'todo',text:'항목 '+i}));
  const ids=blocks.map(b=>b.id);
  const tasks=checklistTasks({id:'page',blocks},ids.toReversed(),[]);
  assert.deepEqual(tasks.map(t=>t.blockId),ids);
  assert.equal(new Set(tasks.map(t=>t.id)).size,100);
});
