import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesRecurrence,expandEvents,updateOccurrence} from '../../../../src/renderer/features/events/recurrence.mjs';
import {validEvents} from '../../../../src/renderer/features/settings/backup.mjs';
import {holiday} from '../../../../src/renderer/features/calendar/holidays.mjs';
import {dueReminders,startedReminders} from '../../../../src/renderer/features/notifications/reminders.mjs';
import {checklist,syncChecks} from '../../../../src/renderer/features/notion/links.mjs';
const event={id:'a',title:'회의',date:'2026-12-14',start:'09:00',end:'10:00',recurrence:{unit:'week'}};
test('monthly and yearly clamp without drifting',()=>{
 const monthly={...event,date:'2026-01-31',recurrence:{unit:'month'}};
 assert.ok(matchesRecurrence(monthly,'2026-02-28'));
 assert.ok(matchesRecurrence(monthly,'2026-03-31'));
 assert.ok(!matchesRecurrence(monthly,'2026-03-28'));
 assert.ok(matchesRecurrence({...event,date:'2024-02-29',recurrence:{unit:'year'}},'2025-02-28'));
});
test('single resize stays valid after changing series time',()=>{
 const one=expandEvents([event],[event.date])[0];
 const [series]=updateOccurrence([event],{...one,end:'11:00'});
 const [r]=expandEvents([{...series,start:'14:00',end:'15:00'}],[event.date]);
 assert.deepEqual([r.start,r.end],['09:00','11:00']);
});
test('moved date survives all day conversion',()=>{
 const one=expandEvents([event],[event.date])[0];
 const [series]=updateOccurrence([event],{...one,date:'2026-12-15'});
 assert.equal(expandEvents([{...series,allDay:true,endDate:event.date}],['2026-12-15'])[0].endDate,'2026-12-15');
});
test('Korean lunar and substitute holidays',()=>{
 assert.equal(holiday('2027-02-07'),'설날');
 assert.equal(holiday('2027-02-09'),'대체공휴일');
 assert.equal(holiday('2027-09-15'),'추석');
 assert.equal(holiday('2027-05-03'),'대체공휴일');
});
test('invalid restore data rejected',()=>{
 assert.equal(validEvents([event,event]),false);
 assert.equal(validEvents([{...event,start:null}]),false);
 assert.equal(validEvents([{...event,exceptions:{[event.date]:{start:null}}}]),false);
 assert.ok(validEvents([{...event,lead:0,priority:'높음',due:'2026-12-17'}]));
});
test('individual reminder settings',()=>{
 const early=new Date(2026,11,14,8,31), start=new Date(2026,11,14,9);
 assert.equal(dueReminders([{...event,lead:30}],early).length,1);
 assert.equal(dueReminders([{...event,lead:0}],early).length,0);
 assert.equal(startedReminders([{...event,lead:0}],start).length,1);
 assert.equal(startedReminders([{...event,lead:-1}],start).length,0);
});
test('nested checklists update immutably',()=>{
 const blocks=[{type:'paragraph',children:[{type:'checkListItem',id:'b',content:[],props:{checked:false}}]}];
 assert.equal(checklist({blocks:syncChecks(blocks,new Map([['b',true]]))})[0].done,true);
 assert.equal(checklist({blocks})[0].done,false);
});
