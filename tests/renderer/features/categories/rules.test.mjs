import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRule,classify,compileRules,cleanReferences,validRules} from '../../../../src/renderer/features/categories/rules.mjs';
import {expandEvents,updateOccurrence} from '../../../../src/renderer/features/events/recurrence.mjs';

const rule={id:'meeting',name:'회의',categoryId:'work',enabled:true,caseSensitive:false,targets:['local','todo'],
  field:'title',operator:'contains',matchMode:'any',keywords:['회의','Meeting','会議'],excludeKeywords:['회의록']};
const other={...rule,id:'dev',excludeKeywords:[],keywords:['개발'],categoryId:'dev'};
const compiled=compileRules([rule,other]);
const event={title:'개발 회의',date:'2026-12-21',color:'violet'};
test('priority, exclusions and multilingual keywords',()=>{
  assert.equal(classify(event,compiled).color,'work');
  assert.equal(classify(event,compileRules([other,rule])).color,'dev');
  assert.equal(classify({...event,title:'개발 회의록'},compiled).color,'dev');
  for(const title of ['MEETING','会議','회의'.normalize('NFD')]) assert.equal(classify({...event,title},compiled).categoryRuleId,'meeting');
  assert.equal(classify(event,compileRules([{...rule,enabled:false}])),event);
});
test('match modes, fields and targets',()=>{
  const check=(patch,item)=>classify({...event,...item},compileRules([{...rule,...patch}])).color;
  assert.equal(check({operator:'starts_with'}),'violet');
  assert.equal(check({operator:'ends_with'}),'work');
  assert.equal(check({operator:'equals'},{title:'회의'}),'work');
  assert.equal(check({caseSensitive:true},{title:'meeting'}),'violet');
  assert.equal(check({field:'note',matchMode:'all',keywords:['개발','회의']},{note:'개발 회의'}),'work');
  assert.equal(check({matchMode:'all'}),'violet');
  assert.equal(check({field:'location',targets:['outlook']},{location:'회의',outlook:true}),'violet');
  assert.equal(check({targets:['local']},{outlook:true}),'work');
  assert.equal(check({targets:['local'],field:'note'},{outlook:true,note:'회의'}),'work');
  assert.equal(check({targets:['todo']},{outlook:true,date:null}),'violet');
  assert.deepEqual(normalizeRule({...rule,targets:['local','outlook']}).targets,['local']);
  assert.deepEqual(normalizeRule({...rule,targets:['outlook']}).targets,['local']);
  assert.equal(normalizeRule({...rule,field:'location'}).enabled,false);
  assert.equal(check({targets:['todo']}),'violet');
  assert.equal(check({targets:['todo']},{date:null}),'work');
});
test('manual default and previous categories survive edits, explicit reset re-evaluates',()=>{
  const manual={...event,categorySource:'manual'};
  assert.equal(classify(manual,compiled),manual);
  assert.equal(classify(manual,compiled,manual,true).color,'work');
  const legacy={...event,color:'old'};
  assert.equal(classify(legacy,compiled),legacy);
  const auto=classify(event,compiled);
  assert.equal(classify({...auto,done:true},compileRules([other]),auto).color,'work');
  assert.equal(classify({...auto,title:'개발'},compiled,auto).color,'dev');
  assert.equal(classify({...auto,title:'기타'},compiled,auto).color,'work');
});
test('same-color manual occurrence remains independent until reset to series',()=>{
  const series={...classify(event,compiled),id:'s',allDay:true,recurrence:{unit:'day'}};
  const [occ]=expandEvents([series],[event.date]);
  const [pinned]=updateOccurrence([series],{...occ,manualOverride:true,categorySource:'manual',done:true});
  const [moved]=expandEvents([{...pinned,color:'dev'}],[event.date]);
  assert.equal(moved.color,'work');
  const [reset]=updateOccurrence([pinned],{...moved,inheritCategory:true});
  assert.deepEqual(reset.exceptions[event.date],{done:true});
});
test('rule and category removal retain completion, notes and exceptions',()=>{
  const item={...classify(event,compiled),note:'keep',exceptions:{a:{deleted:true},b:{color:'work',done:true}}};
  const orphan=cleanReferences(item,new Set(['work']),new Set());
  assert.equal(orphan.categoryRuleId,null);
  assert.equal(orphan.color,'work');
  const clean=cleanReferences(item,new Set(['violet']),new Set());
  assert.equal(clean.color,'violet');
  assert.equal(clean.note,'keep');
  assert.equal(clean.exceptions.a.deleted,true);
  assert.equal(clean.exceptions.b.done,true);
  assert.equal(clean.exceptions.b.color,'violet');
});
test('reject malformed and duplicate rules before restore',()=>{
  const categories=[{id:'work'}];
  assert.ok(validRules([rule],categories));
  for(const rules of [[rule,rule],[{...rule,keywords:[]}],[{...rule,categoryId:'missing'}],[{...rule,operator:'regex'}],[{...rule,targets:['unknown']}]]) assert.ok(!validRules(rules,categories));
});
