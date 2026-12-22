import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { localReminders } from '../../src/electron/outlook.cjs';
import { library } from '../../src/electron/library.cjs';
import { openRecords, registerRecords } from '../../src/electron/records.cjs';
import { recordStorage } from '../../src/renderer/shared/records.mjs';
import { expandEvents } from '../../src/renderer/features/events/recurrence.mjs';
import { STORAGE_KEYS as keys } from '../../src/renderer/shared/storageKeys.mjs';
import { createBackup, parseBackup, replaceData } from '../../src/renderer/features/settings/backup.mjs';
import { reorderPage, deletePageTree, galleryPreviews, linksTo, loadNotionPages, searchPages, removeDatabaseProperty } from '../../src/renderer/features/notion/notionPages.mjs';

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moment-records-'));
  let db = openRecords(dir);
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return {
    dir,
    get db() { return db; },
    restart() {
      db.close();
      db = openRecords(dir);
      return recordStorage(db);
    },
  };
}

const pages = [
  { id: 'p', title: '프로젝트', blocks: [
    { id: 'a', type: 'text', text: '주간 회의' },
    { id: 'b', type: 'text', text: '메모' },
  ], database: { view: 'board', properties: [{ id: 'status', type: 'status', name: '상태' }] } },
  { id: 'sub', parentId: 'p', title: '자료', values: { status: '예정' }, blocks: [] },
];
const events = [{
  id: 'e', date: '2026-12-01', title: '회의', allDay: true, pageId: 'p', blockId: 'a',
  recurrence: { unit: 'day' }, exceptions: { '2026-12-02': { date: null }, '2026-12-03': { deleted: true } },
}];
const source = {
  [keys.events]: JSON.stringify(events),
  [keys.notionPages]: JSON.stringify(pages),
  [keys.categories]: JSON.stringify([{ id: 'violet', color: '#aaaaff', name: '기본', shape: 'heart' }]),
  [keys.theme]: 'dark',
};
const original = JSON.stringify(createBackup({ getItem: key => source[key] ?? null }));
const data = parseBackup(original);

// Seed the exact v1 wire format using the existing renderer, including WAL rows.
function legacyProfile(t, sourceData = data) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moment-v1-'));
  const file = path.join(dir,'moment.sqlite');
  const db = new DatabaseSync(file);
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive:true, force:true });
  });
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE records(key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL) WITHOUT ROWID;
    PRAGMA user_version=1`);
  const add = db.prepare('INSERT INTO records VALUES(?,?)');
  recordStorage({
    load: () => null,
    commit: ({changes}) => { for (const pair of changes) add.run(...pair); },
  }).replace(sourceData,original);
  return {dir,db};
}

test('v1 WAL migration keeps an independent backup, installs relational tables and runs only once', t => {
  const {dir,db} = legacyProfile(t);
  const prior = db.prepare('SELECT * FROM records ORDER BY key').all();
  for (let i=0; i<2; i++) {
    const store = openRecords(dir);
    try { assert.deepEqual(createBackup(recordStorage(store)).data, data); }
    finally { store.close(); }
  }
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,3);
  assert.equal(db.prepare("SELECT name FROM sqlite_schema WHERE name='records'").get(),undefined);
  assert.equal(db.prepare('SELECT title FROM events WHERE event_date=?').get('2026-12-01').title,'회의');
  assert.equal(db.prepare('SELECT value_text FROM cells').get().value_text,'예정');
  const backups = fs.readdirSync(dir).filter(f=>f.endsWith('.sqlite') && f.startsWith('before-v2-'));
  assert.equal(backups.length,1);
  const backup = new DatabaseSync(path.join(dir,backups[0]),{readOnly:true});
  try {
    assert.equal(backup.prepare('PRAGMA user_version').get().user_version,1);
    assert.deepEqual(backup.prepare('SELECT * FROM records ORDER BY key').all(),prior);
  } finally { backup.close(); }
});

test('failed v1 migration leaves original rows and version intact for a retry', t => {
  const {dir,db} = legacyProfile(t);
  db.prepare('INSERT INTO records VALUES(?,?)').run('broken','bad');
  const prior = db.prepare('SELECT * FROM records ORDER BY key').all();
  assert.throws(()=>openRecords(dir));
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,1);
  assert.deepEqual(db.prepare('SELECT * FROM records ORDER BY key').all(), prior);
  assert.equal(db.prepare("SELECT name FROM sqlite_schema WHERE name='events'").get(),undefined);
  db.exec("DELETE FROM records WHERE key='broken'");
  const store = openRecords(dir);
  try { assert.deepEqual(createBackup(recordStorage(store)).data, data); }
  finally { store.close(); }
});

test('existing v2 adds an isolated Outlook cache, retained across edits and cleared on restore', t => {
  let db;
  t.after(() => db?.close());
  const store = fixture(t);
  recordStorage(store.db).replace(data, original);
  db = new DatabaseSync(path.join(store.dir, 'moment.sqlite'));
  db.exec(`DROP TABLE outlook_occurrences; DROP TABLE outlook_settings; DROP TABLE outlook_events;
    DROP TABLE outlook_calendars;
    CREATE TABLE outlook_events(store_id,folder_id,entry_id,event_json,source_recurrence_json,synced_at);`);
  const series = {
    id:'outlook:sample', title:'주간 회의', date:'2026-12-01', allDay:true,
    recurrence:{ unit:'week', interval:1, weekdays:[2] },
    exceptions:{ '2026-12-08':{ date:'2026-12-09' }, '2026-12-15':{ deleted:true } },
  };
  db.prepare('INSERT INTO outlook_events VALUES(?,?,?,?,?,?)')
    .run('store','calendar','entry',JSON.stringify(series),'{"Interval":1}',123);
  const upgraded = store.restart();
  assert.deepEqual(createBackup(upgraded).data, data);
  upgraded.writeCollection(keys.events, []);
  const reopened = store.restart();
  const read = () => db.prepare('SELECT * FROM outlook_events').get();
  const row = read();
  assert.equal(row.source_recurrence_json, '{"Interval":1}');
  const dates = ['2026-12-01','2026-12-08','2026-12-09','2026-12-15'];
  assert.deepEqual(expandEvents([store.db.outlook().events[0]], dates).map(e => e.date), [dates[0],dates[2]]);
  assert.deepEqual(JSON.parse(createBackup(reopened).data[keys.events]), []);
  assert.throws(() => store.db.commit({ replaceAll:true, changes:[['invalid','bad']] }));
  assert.deepEqual(read(), row);
  replaceData(reopened, data);
  assert.equal(read(), undefined);
  assert.deepEqual(createBackup(store.restart()).data, data);
});

test('migration preserves nested records, links, Korean search and legacy backup roundtrip', t => {
  const store = fixture(t);
  const storage = recordStorage(store.db);
  assert.equal(storage.needsMigration, true);
  storage.replace(data, original);
  const restored = store.restart();
  assert.equal(restored.needsMigration, false);
  assert.equal(fs.readFileSync(path.join(store.dir, 'before-sqlite.json'), 'utf8'), original);
  assert.deepEqual(createBackup(restored).data, data);
  assert.deepEqual(searchPages(loadNotionPages(JSON.parse(restored.getItem(keys.notionPages))), '간 회').map(p => p.id), ['p']);
  restored.removeItem(keys.theme);
  restored.writeCollection(keys.events, []);
  replaceData(restored, data);
  assert.deepEqual(createBackup(store.restart()).data, data);
  assert.throws(() => store.db.commit({ changes: [], original }));
});

test('failed migration rolls back rows and schema flag, then retries exactly once', t => {
  const store = fixture(t);
  const changes = [[JSON.stringify([keys.theme]), 'dark'], ['invalid key', 'x']];
  assert.throws(() => store.db.commit({ original, changes }));
  assert.equal(store.db.load(), null);
  store.restart().replace(data, original);
  assert.deepEqual(createBackup(store.restart()).data, data);
});

test('only edited blocks and exceptions are written; removal and ordering persist', t => {
  const { db } = fixture(t);
  let changes;
  const storage = recordStorage({ load: db.load, commit: patch => { changes = patch.changes; db.commit(patch); } });
  storage.replace(data, original);
  const edited = { ...pages[0], blocks: [{ ...pages[0].blocks[0], text: '변경' }, pages[0].blocks[1]] };
  storage.writeCollection(keys.notionPages, [edited, pages[1]]);
  assert.deepEqual(changes.map(([key]) => JSON.parse(key)), [[keys.notionPages, 'p', 'blocks', 'a']]);
  storage.writeCollection(keys.events, [{ ...events[0], exceptions: { ...events[0].exceptions, '2026-12-02': { done: true } } }]);
  assert.deepEqual(changes.map(([key]) => JSON.parse(key)), [[keys.events, 'e', 'exceptions', '2026-12-02']]);
  storage.writeCollection(keys.notionPages, [pages[1], edited]);
  assert.deepEqual(JSON.parse(recordStorage(db).getItem(keys.notionPages)), [pages[1], edited]);
  storage.writeCollection(keys.notionPages, []);
  assert.equal(db.load().some(([key]) => JSON.parse(key)[0] === keys.notionPages && JSON.parse(key).length > 1), false);
});

test('failed replacement leaves the persisted data and live cache intact', t => {
  const store = fixture(t);
  const storage = recordStorage(store.db);
  storage.replace(data, original);
  assert.throws(() => storage.replace({ [keys.theme]: 'light', invalid: 'bad' }));
  assert.deepEqual(createBackup(storage).data, data);
  assert.deepEqual(createBackup(store.restart()).data, data);
});

test('nested edits, linked page deletion and undo agree with exported data and restart', t => {
  const store = fixture(t);
  const storage = recordStorage(store.db);
  const child = { id:'nested', type:'checkListItem', props:{checked:false}, content:[], children:[] };
  const block = { id:'parent', type:'paragraph', props:{}, content:[], children:[child] };
  const docs = [{...pages[0], blocks:[block]}, pages[1]];
  const linked = [{ ...events[0], blockId:'nested', exceptions:{'2026-12-02':{pageId:'p',blockId:'nested'}} }];
  const snapshot = {...data, [keys.notionPages]:JSON.stringify(docs), [keys.events]:JSON.stringify(linked)};
  storage.replace(snapshot,JSON.stringify(snapshot));
  storage.writeCollection(keys.notionPages,[{...docs[0],blocks:[{...block,children:[]}]},docs[1]]);
  const [unlinked] = JSON.parse(storage.getItem(keys.events));
  assert.equal(unlinked.pageId,'p');
  assert.equal(unlinked.blockId,null);
  assert.equal(unlinked.exceptions['2026-12-02'].blockId,null);
  storage.writeCollection(keys.notionPages,docs);
  assert.deepEqual(createBackup(storage).data,snapshot);
  storage.writeCollection(keys.notionPages,[]);
  assert.equal(JSON.parse(createBackup(storage).data[keys.events])[0].pageId,null);
  storage.writeCollection(keys.notionPages,docs);
  assert.deepEqual(createBackup(store.restart()).data,snapshot);
});

test('data types, empty relations, user properties and page moves round trip', t => {
  const store = fixture(t);
  const storage = recordStorage(store.db);
  const database = { view:'board', sortBy:'done', properties:[
    {id:'done',name:'완료',type:'checkbox'},
    {id:'target',name:'연결',type:'relation'},
    {id:'empty',name:'빈 값',type:'relation'},
    {id:'status',name:'상태',type:'select',options:['A','B']},
  ] };
  const docs = [{...pages[0],database}, {...pages[1],values:{done:false,target:'p',empty:'',status:'A'}}];
  const snapshot = {...data, [keys.notionPages]:JSON.stringify(docs)};
  storage.replace(snapshot,JSON.stringify(snapshot));
  storage.writeCollection(keys.notionPages,[docs[0], {...docs[1],parentId:null}]);
  const reloaded = store.restart();
  assert.deepEqual(JSON.parse(reloaded.getItem(keys.notionPages))[1].values,docs[1].values);
  reloaded.writeCollection(keys.notionPages,docs);
  assert.deepEqual(createBackup(store.restart()).data,snapshot);
});

test('foreign frames cannot access the record store', () => {
  let handle;
  registerRecords({ app: { once() {} }, ipcMain: { on: (_, fn) => { handle = fn; } }, isMainFrame: () => false });
  const event = {};
  handle(event, 'load');
  assert.equal(event.returnValue.ok, false);
});

test('.moment restores original media and database references on a separate profile', async t => {
  const from = fixture(t);
  const to = fixture(t);
  const media = library(path.join(from.dir, 'attachments'));
  const target = library(path.join(to.dir, 'attachments'));
  const bytes = Buffer.from('example video bytes');
  const id = await media.start('video/mp4');
  await media.append(id, bytes);
  const url = await media.finish(id, bytes.length);
  const block = { id: 'media', type: 'video', props: { url, name: '영상.mp4' }, children: [] };
  const initial = { ...data, [keys.notionPages]: JSON.stringify([
    { ...pages[0], blocks: [...pages[0].blocks, block] }, pages[1],
  ]) };
  const saved = recordStorage(from.db);
  saved.replace(initial, JSON.stringify({ data: initial }));
  const file = path.join(from.dir, 'test.moment');
  assert.equal(await media.save(file, createBackup(saved), {}), 1);
  const { files, text } = await target.inspect(file);
  const dest = recordStorage(to.db);
  dest.replace(data, original);
  await target.restore(file, files);
  replaceData(dest, parseBackup(text));
  assert.deepEqual(createBackup(to.restart()).data, initial);
  const response = await target.serve(new Request(url));
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
});

test('completion survives .moment export, restore over unchecked items and restart', async t => {
  const from = fixture(t), to = fixture(t);
  const date = '2026-12-01';
  const items = [
    {id:'inbox',title:'TODO',date:null,done:false},
    {id:'timed',title:'일정',date,start:'10:00',end:'11:00',done:false},
    {id:'linked',title:'체크리스트',date,allDay:true,pageId:'p',blockId:'a',done:false},
    {...events[0],done:false},
  ];
  const docs = [{...pages[0],blocks:[{id:'a',type:'checkListItem',props:{checked:false},content:[],children:[]}]}];
  const seed = {...data,[keys.events]:JSON.stringify(items),[keys.notionPages]:JSON.stringify(docs)};
  for (const store of [from,to]) recordStorage(store.db).replace(seed,JSON.stringify(seed));
  const source = recordStorage(from.db,{lazyPages:true});
  const completed = items.map(item => item.recurrence
    ? {...item,exceptions:{...item.exceptions,[date]:{done:true}}}
    : {...item,done:true});
  source.writeCollection(keys.events,completed);
  source.writeCollection(keys.notionPages,[{...docs[0],blocks:[{...docs[0].blocks[0],props:{checked:true}}]}]);
  const file = path.join(from.dir,'completed.moment');
  await library(path.join(from.dir,'attachments')).save(file,createBackup(source));
  const target = library(path.join(to.dir,'attachments'));
  const {text,files} = await target.inspect(file);
  const snapshot = parseBackup(text);
  assert.deepEqual(JSON.parse(snapshot[keys.events]),completed);
  await target.restore(file,files);
  replaceData(recordStorage(to.db,{lazyPages:true}),snapshot);
  to.restart();
  const reopened = recordStorage(to.db,{lazyPages:true});
  const restored = JSON.parse(reopened.getItem(keys.events));
  assert.deepEqual(restored,completed);
  assert.deepEqual(expandEvents(restored,[date,'2026-12-04']).map(item=>item.done),[true,true,true,true,false,false]);
  assert.equal(to.db.loadIndex().checks[0].done,1);
  assert.equal(reopened.pageList()[0].blocks[0].props.checked,true);
});

test('a failed incremental write can be retried with the same immutable value', t => {
  const { db } = fixture(t);
  let fail = false;
  const store = recordStorage({ load: db.load, commit(payload) {
    if (fail) throw new Error('disk full');
    db.commit(payload);
  } });
  store.replace(data, original);
  const edited = [{ ...events[0], title: '새 제목' }];
  fail = true;
  assert.throws(() => store.writeCollection(keys.events, edited), /disk full/);
  assert.deepEqual(JSON.parse(store.getItem(keys.events)), events);
  fail = false;
  store.writeCollection(keys.events, edited);
  assert.deepEqual(JSON.parse(recordStorage(db).getItem(keys.events)), edited);
});

test('callout images and their resized widths survive SQLite and backup restore alongside a TOC', t => {
  const store = fixture(t);
  const storage = recordStorage(store.db);
  storage.replace(data, original);
  const image = { id:'image-1', type:'image', props:{
    url:'moment-media://local/' + 'a'.repeat(64) + '.png', previewWidth:240,
  }, children:[] };
  const blocks = [
    { id:'toc', type:'workspaceToc', props:{}, children:[] },
    { id:'heading', type:'heading', props:{level:2}, content:[{type:'text',text:'계획',styles:{}}], children:[] },
    { id:'box', type:'workspaceCallout', props:{}, content:[], children:[image] },
  ];
  const docs = JSON.parse(storage.getItem(keys.notionPages));
  storage.writeCollection(keys.notionPages,[{...docs[0], blocks},...docs.slice(1)]);
  const snapshot = parseBackup(JSON.stringify(createBackup(store.restart())));
  assert.deepEqual(JSON.parse(snapshot[keys.notionPages])[0].blocks,blocks);
  const second = fixture(t);
  recordStorage(second.db).replace(snapshot, JSON.stringify(snapshot));
  assert.deepEqual(JSON.parse(second.restart().getItem(keys.notionPages))[0].blocks,blocks);
});

test('page emoji survives incremental writes, SQLite restart, backup restore and reset', t => {
  const source = fixture(t);
  const storage = recordStorage(source.db);
  storage.replace(data, original);
  const updated = pages.map((page, i) => ({ ...page, emoji: i ? '👩🏽‍💻' : '📚' }));
  storage.writeCollection(keys.notionPages, updated);
  const reopened = source.restart();
  assert.deepEqual(JSON.parse(reopened.getItem(keys.notionPages)), updated);
  const backup = parseBackup(JSON.stringify(createBackup(reopened)));
  const target = fixture(t);
  recordStorage(target.db).replace(backup, JSON.stringify(backup));
  const restored = target.restart();
  assert.deepEqual(JSON.parse(restored.getItem(keys.notionPages)), updated);
  const reset = [{ ...updated[0], emoji: null }, updated[1]];
  restored.writeCollection(keys.notionPages, reset);
  assert.deepEqual(JSON.parse(target.restart().getItem(keys.notionPages)), reset);
});

test('database property deletion survives SQLite restart and restore without losing entry pages', t => {
  const source = fixture(t);
  const store = recordStorage(source.db);
  store.replace(data, original);
  const edited = removeDatabaseProperty(pages, 'p', 'status');
  store.writeCollection(keys.notionPages, edited);
  const reopened = source.restart();
  assert.deepEqual(JSON.parse(reopened.getItem(keys.notionPages)), edited);
  const backup = parseBackup(JSON.stringify(createBackup(reopened)));
  const target = fixture(t);
  recordStorage(target.db).replace(backup, JSON.stringify(backup));
  assert.deepEqual(JSON.parse(target.restart().getItem(keys.notionPages)), edited);
  reopened.writeCollection(keys.notionPages, pages);
  assert.deepEqual(JSON.parse(source.restart().getItem(keys.notionPages)), pages);
});


const snapshot = {store:'store',folder:'folder',name:'기본',account:'example',entries:[
  {entryId:'single',title:'단일',date:'2026-12-01',endDate:'2026-12-02',allDay:false,start:'23:00',end:'02:00'},
  {entryId:'series',globalId:'unique',title:'반복',date:'2026-12-01',endDate:'2026-12-01',allDay:true,
    pattern:{type:1,interval:1,mask:4},exceptions:{
      '2026-12-08':{date:'2026-12-09',endDate:'2026-12-09',title:'이동',allDay:true},
      '2026-12-15':{deleted:true}
    }}
]};
function outlookFixture(t) {
  const store = fixture(t);
  recordStorage(store.db).replace(data,original);
  store.db.syncOutlook(snapshot);
  return store;
}

test('Outlook edits are local, shared across the series except completion, and survive sync and restart',t=>{
  const store = outlookFixture(t);
  const dates = ['2026-12-01','2026-12-09','2026-12-15','2026-12-22'];
  const occurrences = () => expandEvents(store.db.outlook().events.filter(e=>e.recurrence),dates).sort((a,b)=>a.date.localeCompare(b.date));
  const [first,moved] = occurrences();
  assert.equal(first.color,'violet');
  assert.equal(first.lead,-1);
  assert.equal(moved.title,'이동');
  assert.equal(occurrences().length,3);
  store.db.editOutlook({...moved,note:'메모',link:'https://example.org',priority:'높음',color:'violet',lead:5,pageId:'p',
    title:'변조',start:'00:05',date:'2000-01-01',done:true});
  const changed = structuredClone(snapshot);
  changed.entries[1].entryId='changed';
  changed.entries[1].title='변경';
  store.db.syncOutlook(changed);
  store.db.outlookInterval(0);
  const reopened = store.restart();
  assert.equal(store.db.outlook().sync_interval,0);
  assert.deepEqual(occurrences().map(e=>[e.title,e.done,e.date]),[['변경',false,dates[0]],['이동',true,dates[1]],['변경',false,dates[3]]]);
  for (const item of occurrences()) {
    assert.equal(item.seriesId,first.seriesId);
    assert.equal(item.color,'violet');
    assert.equal(item.note,'메모');
    assert.equal(item.pageId,'p');
    assert.equal(item.lead,5);
  }
  assert.deepEqual(createBackup(reopened).data,data);
  store.db.editOutlook({...occurrences()[1],done:false});
  assert.ok(occurrences().every(e=>!e.done));
  replaceData(reopened,data);
  assert.deepEqual(store.db.outlook(),{connected:false,events:[]});
});

test('Outlook sync rolls back incomplete reads and disconnect only clears Outlook data',t=>{
  const store = outlookFixture(t);
  const before = store.db.outlook();
  assert.throws(()=>store.db.syncOutlook({...snapshot,store:'other'}));
  assert.throws(()=>store.db.syncOutlook({...snapshot,entries:[{...snapshot.entries[0],title:'변경'},{entryId:'bad'}]}));
  assert.deepEqual(store.db.outlook(),before);
  const single = before.events.find(e=>!e.recurrence);
  assert.equal(expandEvents([single],['2026-12-02']).length,1);
  store.db.editOutlook({...single,note:'비공개',done:true});
  store.db.syncOutlook({...snapshot,entries:[snapshot.entries[0]]});
  assert.equal(store.db.outlook().events.length,1);
  assert.equal(store.db.outlook().events[0].done,true);
  store.db.disconnectOutlook();
  const reopened = store.restart();
  assert.deepEqual(createBackup(reopened).data,data);
  assert.equal(store.db.outlook().connected,false);
  const again = store.db.syncOutlook(snapshot);
  assert.ok(again.events.every(e=>!e.note && !e.done));
});

test('monthly nth weekday and last weekday follow Outlook masks',t=>{
  const store=outlookFixture(t);
  const source={...snapshot.entries[1],date:'2026-12-16',endDate:'2026-12-16',exceptions:{}};
  const read=pattern=>store.db.syncOutlook({...snapshot,entries:[{...source,pattern}]}).events;
  const dates=['2026-12-16','2026-12-23','2026-12-31','2027-01-20','2027-01-29'];
  assert.deepEqual(expandEvents(read({type:3,mask:8,instance:3,interval:1}),dates).map(e=>e.date),[dates[0],dates[3]]);
  assert.deepEqual(expandEvents(read({type:3,mask:62,instance:5,interval:1}),dates).map(e=>e.date),[dates[2],dates[4]]);
});

test('backup excludes active, snoozed and seen Outlook reminders',()=>{
  const local={eventId:'abc',key:'["abc","day"]'};
  const external={eventId:'outlook-xyz::day',key:'["outlook-xyz::day","day"]',title:'외부'};
  const state=localReminders({seen:{[local.key]:1,[external.key]:2},active:[local,external],snoozed:[{reminder:local},{reminder:external}]});
  assert.deepEqual(state,{seen:{[local.key]:1},active:[local],snoozed:[{reminder:local}]});
});

test('.moment archive contains no Outlook source, user edits, identifiers or reminder data',async t=>{
  const store=outlookFixture(t);
  const item=store.db.outlook().events[0];
  store.db.editOutlook({...item,note:'private-outlook-note',done:true});
  const reminder={eventId:item.id,key:JSON.stringify([item.id,item.date]),title:'private-outlook-title'};
  const state=localReminders({active:[reminder],seen:{[reminder.key]:10},snoozed:[{reminder}]});
  const file=path.join(store.dir,'export.moment');
  const media=library(path.join(store.dir,'attachments'));
  await media.save(file,createBackup(recordStorage(store.db)),state);
  const bytes=fs.readFileSync(file);
  for (const value of [item.id,'private-outlook-note','private-outlook-title','outlook-unassigned','단일','반복','example']) {
    assert.equal(bytes.includes(Buffer.from(value)),false);
  }
  const archive=await media.inspect(file);
  assert.deepEqual(parseBackup(archive.text),data);
  assert.deepEqual(archive.state,{seen:{},active:[],snoozed:[]});
});

test('deleting a linked category or page keeps the Outlook appointment and note',t=>{
  const store=outlookFixture(t);
  const local=recordStorage(store.db);
  const categories=JSON.parse(data[keys.categories]);
  local.writeCollection(keys.categories,[...categories,{id:'team',name:'팀',color:'#112233'}]);
  store.db.editOutlook({...store.db.outlook().events[0],color:'team',pageId:'p',note:'keep'});
  local.writeCollection(keys.categories,categories);
  local.writeCollection(keys.notionPages,[]);
  const event=store.db.outlook().events.find(e=>e.note==='keep');
  assert.equal(event.color,'violet');
  assert.equal(event.pageId,null);
});

test('Outlook excludes canceled meetings and only the affected recurring dates',t=>{
  const store=outlookFixture(t);
  const [single,series]=snapshot.entries;
  const sync=entries=>store.db.syncOutlook({...snapshot,entries}).events;
  const result=sync([
    {...single,meetingStatus:5},
    {...single,entryId:'received-canceled',meetingStatus:7},
    {...series,meetingStatus:3,exceptions:{
      ...series.exceptions,'2026-12-08':{meetingStatus:7},'2026-12-22':{meetingStatus:5}
    }},
    {...single,entryId:'normal',meetingStatus:1,title:'취소 여부 검토'}
  ]);
  assert.deepEqual(result.map(e=>e.title).sort(),['반복','취소 여부 검토'].sort());
  const dates=['2026-12-01','2026-12-08','2026-12-09','2026-12-15','2026-12-22','2026-12-29'];
  assert.deepEqual(expandEvents(result.filter(e=>e.recurrence),dates).map(e=>e.date),[dates[0],dates[5]]);
  assert.equal(sync([{...series,meetingStatus:7}]).length,0);
});

test('rolling Outlook snapshots hide absent rows but recover their edits after restart',t=>{
  const store=outlookFixture(t);
  const [item]=store.db.outlook().events.filter(e=>e.recurrence);
  const [occurrence]=expandEvents([item],['2026-12-01']);
  store.db.editOutlook({...occurrence,done:true,note:'유지',color:'violet'});
  const sync=(entries,windowStart)=>store.db.syncOutlook({...snapshot,entries,windowStart}).events;
  assert.deepEqual(sync([],'2027-01-10'),[]);
  store.restart();
  assert.deepEqual(store.db.outlook().events,[]);
  const [back]=sync([snapshot.entries[1]],'2026-12-01');
  assert.equal(back.id,item.id);
  assert.equal(back.note,'유지');
  assert.equal(back.color,'violet');
  assert.equal(expandEvents([back],['2026-12-01'])[0].done,true);
  sync([],'2027-01-10');
  store.db.disconnectOutlook();
  assert.equal(sync([snapshot.entries[1]],'2026-12-01')[0].note,null);
});

test('Outlook incomplete window rolls back changes and succeeds on retry', t => {
  const store = outlookFixture(t);
  const before = store.db.outlook();
  const changed = {...snapshot.entries[0],title:'갱신'};
  const sync = entries => store.db.syncOutlook({...snapshot,windowStart:'2026-12-01',entries});
  assert.throws(()=>sync([changed,{...snapshot.entries[1],pattern:{type:1,interval:0}}]), /Invalid recurrence/);
  assert.throws(()=>sync([changed,changed]), /Invalid entry/);
  store.restart();
  assert.deepEqual(store.db.outlook(),before);
  assert.equal(sync([changed]).events[0].title,'갱신');
});

test('Outlook returning under a different EntryID restores edits only for a unique global ID', t => {
  const store = outlookFixture(t);
  const sync = entries => store.db.syncOutlook({...snapshot,windowStart:'2026-12-01',entries}).events;
  const series = snapshot.entries[1];
  const original = store.db.outlook().events.find(e=>e.recurrence);
  store.db.editOutlook({...original,note:'보존',lead:30});
  sync([]);
  const [back] = sync([{...series,entryId:'moved'}]);
  assert.deepEqual([back.id,back.note,back.lead],[original.id,'보존',30]);
  sync([]);
  const ambiguous = sync(['a','b'].map(entryId=>({...series,entryId})));
  assert.equal(ambiguous.length,2);
  assert.ok(ambiguous.every(e=>!e.note && e.id!==original.id));
});

test('Outlook empty window hides edited items and prunes untouched ones across restarts', t => {
  const store = outlookFixture(t);
  const sync = entries => store.db.syncOutlook({...snapshot,windowStart:'2026-12-01',entries}).events;
  const single = store.db.outlook().events.find(e=>!e.recurrence);
  store.db.editOutlook({...single,note:'기록',done:true});
  assert.deepEqual(sync([]),[]);
  const reopened = store.restart();
  assert.deepEqual(createBackup(reopened).data,data);
  const db = new DatabaseSync(path.join(store.dir,'moment.sqlite'),{readOnly:true});
  try { assert.deepEqual(db.prepare('SELECT id FROM outlook_events').all().map(r=>r.id),[single.id]); }
  finally { db.close(); }
  replaceData(reopened,data);
  const fresh = sync(snapshot.entries).find(e=>!e.recurrence);
  assert.equal(fresh.note,null);
  assert.equal(fresh.done,false);
});

// Model the source separately: a 31-day result does not tell us why an ID is missing.
function outlookSource(t) {
  const store = fixture(t);
  recordStorage(store.db).replace(data,original);
  const event = {entryId:'tracked',globalId:'original',title:'회의',allDay:true,date:'2026-12-02',endDate:'2026-12-02'};
  const other = {...event,entryId:'other',globalId:'other',title:'유지',date:'2026-12-17',endDate:'2026-12-17'};
  const source = new Map([[event.entryId,event],[other.entryId,other]]);
  function query(windowStart='2026-12-02') {
    const until = new Date(Date.parse(windowStart) + 31 * 86400000).toISOString().slice(0,10);
    return {...snapshot,windowStart,entries:[...source.values()].filter(e=>e.date < until && e.endDate >= windowStart)};
  }
  const sync = start => store.db.syncOutlook(query(start)).events;
  const first = sync().find(e=>e.title===event.title);
  store.db.editOutlook({...first,note:'기존 메모',done:true,lead:30,pageId:'p'});
  return {store,source,event,query,sync,id:first.id};
}

test('Outlook absence: D-15 ages out at D-16 without deleting local edits',t=>{
  const {store,source,event,sync,id} = outlookSource(t);
  assert.equal(sync().find(e=>e.id===id).note,'기존 메모');
  assert.deepEqual(sync('2026-12-03').map(e=>e.title),['유지']);
  assert.ok(source.has(event.entryId));
  store.restart();
  assert.ok(!store.db.outlook().events.some(e=>e.id===id));
  const back = sync().find(e=>e.id===id);
  assert.deepEqual([back.note,back.done,back.lead,back.pageId],['기존 메모',true,30,'p']);
});

test('Outlook absence: moving to D+16 and deleting produce identical partial results',t=>{
  const {source,event,query,sync,id} = outlookSource(t);
  source.set(event.entryId,{...event,date:'2027-01-02',endDate:'2027-01-02'});
  const moved = query();
  assert.deepEqual(sync().map(e=>e.title),['유지']);
  source.delete(event.entryId);
  assert.deepEqual(query(),moved);
  assert.deepEqual(sync().map(e=>e.title),['유지']);
  source.set(event.entryId,{...event,date:'2027-01-02',endDate:'2027-01-02'});
  const back = sync('2026-12-03').find(e=>e.id===id);
  assert.equal(back.date,'2027-01-02');
  assert.equal(back.note,'기존 메모');
});

test('Outlook absence: deleted source stays hidden and an identical replacement never inherits its settings',t=>{
  const {store,source,event,sync,id} = outlookSource(t);
  source.delete(event.entryId);
  assert.deepEqual(sync().map(e=>e.title),['유지']);
  store.restart();
  assert.deepEqual(store.db.outlook().events.map(e=>e.title),['유지']);
  const db = new DatabaseSync(path.join(store.dir,'moment.sqlite'),{readOnly:true});
  try {
    assert.equal(db.prepare('SELECT note FROM outlook_settings WHERE event_id=?').get(id).note,'기존 메모');
  } finally { db.close(); }
  source.set('new',{...event,entryId:'new',globalId:'different'});
  const replacement = sync().find(e=>e.title===event.title);
  assert.notEqual(replacement.id,id);
  assert.deepEqual([replacement.note,replacement.done,replacement.lead,replacement.pageId],[null,false,-1,null]);
});

test('Outlook absence: explicit deleted occurrence stays suppressed when its date returns to the window',t=>{
  const store = outlookFixture(t);
  const series = snapshot.entries[1];
  const sync = (entries,windowStart) => store.db.syncOutlook({...snapshot,entries,windowStart}).events;
  const [first] = sync([{...series,exceptions:{}}],'2026-12-01');
  const [occurrence] = expandEvents([first],['2026-12-15']);
  store.db.editOutlook({...occurrence,note:'반복 메모',done:true});
  assert.deepEqual(sync([],'2026-10-01'),[]);
  store.restart();
  const [back] = sync([series],'2026-12-01');
  assert.equal(back.id,first.id);
  assert.equal(back.exceptions['2026-12-15'].deleted,true);
  const visible = expandEvents([back],['2026-12-15','2026-12-22']);
  assert.deepEqual(visible.map(e=>[e.date,e.note,e.done]),[['2026-12-22','반복 메모',false]]);
});

test('lazy pages: startup, backlinks, search and gallery do not fetch editor blocks', t => {
  const store = fixture(t);
  const notes = [
    {id:'a', title:'First', blocks:[{id:'a0',type:'page',text:'link',targetId:'b'}]},
    {id:'b', title:'Second', blocks:[{id:'b0',type:'text',text:'private body'}]},
    {id:'c', title:'Legacy',body:'legacy body'},
  ];
  const seed = {...data, [keys.events]:'[]', [keys.notionPages]:JSON.stringify(notes)};
  recordStorage(store.db).replace(seed, JSON.stringify(seed));
  const reads = [];
  const db = store.db;
  const index = db.loadIndex();
  assert.doesNotMatch(JSON.stringify(index),/private body|legacy body/);
  const storage = recordStorage({...db, load(){throw Error('full read')},
    pageBlocks(id){reads.push(id);return db.pageBlocks(id)}}, {lazyPages:true});
  const list = storage.pageList();
  assert.equal(linksTo(list[0],'b'),true);
  assert.deepEqual(searchPages(list,'private').map(p=>p.id), ['b']);
  assert.deepEqual(galleryPreviews(list), ['link','private body','legacy body']);
  storage.writeCollection(keys.notionPages,[list[1],list[0],list[2]]);
  assert.deepEqual(reads,[]);
  assert.equal(list[1].blocks[0].text,'private body');
  assert.equal(list[1].blocks[0].text,'private body');
  assert.deepEqual(reads,['b']);
  assert.equal(list[2].blocks[0].text,'legacy body');
  assert.deepEqual(reads,['b','c']);
});

test('lazy pages: edit, delete, undo, backup and restart preserve unopened content', t => {
  const store = fixture(t);
  recordStorage(store.db).replace(data,original);
  const storage = recordStorage(store.db,{lazyPages:true});
  assert.deepEqual(createBackup(storage).data,data);
  const list = storage.pageList();
  const edited = [list[0], {...list[1], blocks:[{id:'x',type:'text',text:'new'}]}];
  storage.writeCollection(keys.notionPages,edited);
  assert.deepEqual(JSON.parse(storage.getItem(keys.notionPages))[0],pages[0]);
  storage.writeCollection(keys.notionPages,[]);
  storage.writeCollection(keys.notionPages,edited);
  const snapshot = createBackup(storage);
  const reopened = store.restart();
  assert.deepEqual(loadNotionPages(JSON.parse(reopened.getItem(keys.notionPages))),edited);
  assert.deepEqual(createBackup(reopened).data,snapshot.data);
  assert.equal(JSON.parse(snapshot.data[keys.events])[0].blockId,'a');
});

test('lazy pages: an older v2 profile adds the link index and restores unopened pages', t => {
  const store = fixture(t);
  const seed = {...data,[keys.notionPages]:JSON.stringify([
    {...pages[0],blocks:[...pages[0].blocks,{id:'link',type:'workspacePage',props:{targetId:'sub'},children:[]}]},
    pages[1],
  ])};
  recordStorage(store.db).replace(seed,JSON.stringify(seed));
  const file = path.join(store.dir,'moment.sqlite');
  const prior = new DatabaseSync(file);
  try { prior.exec('DROP INDEX blocks_page_links'); } finally { prior.close(); }
  store.restart();
  const check = new DatabaseSync(file,{readOnly:true});
  try {
    assert.equal(check.prepare('PRAGMA user_version').get().user_version,3);
    const plan = check.prepare("EXPLAIN QUERY PLAN SELECT page_id,content_json FROM blocks WHERE kind IN ('workspacePage','page')").all();
    assert.ok(plan.some(row=>row.detail.includes('blocks_page_links')));
  } finally { check.close(); }
  const storage = recordStorage(store.db,{lazyPages:true});
  assert.equal(linksTo(storage.pageList()[0],'sub'),true);
  const backup = parseBackup(JSON.stringify(createBackup(storage)));
  storage.replace({...backup, [keys.notionPages]:'[]', [keys.events]:'[]'});
  storage.replace(backup);
  store.restart();
  assert.deepEqual(createBackup(recordStorage(store.db,{lazyPages:true})).data,seed);
});

test('lazy pages: a failed read can be retried and never commits an empty body', t => {
  const store = fixture(t);
  recordStorage(store.db).replace(data,original);
  let attempts = 0;
  const storage = recordStorage({...store.db,pageBlocks(id) {
    if (!attempts++) throw Error('unavailable');
    return store.db.pageBlocks(id);
  }}, {lazyPages:true});
  const first = storage.pageList()[0];
  assert.throws(()=>first.blocks,/unavailable/);
  assert.deepEqual(first.blocks,pages[0].blocks);
  assert.deepEqual(createBackup(store.restart()).data,data);
});

test('page move: detach DB row, delete former parent, undo and restore linked branch from backup', t => {
  const store = fixture(t);
  const docs = [
    {...pages[0], database:{view:'table',properties:[
      {id:'done',type:'checkbox',name:'Done'}, {id:'ref',type:'relation',name:'Link'},
      {id:'status',type:'status',name:'Status'},
    ]}},
    {...pages[1], favorite:true, values:{done:false,ref:'leaf',status:'예정'},
      blocks:[{id:'link',type:'page',text:'child',targetId:'leaf'}]},
    {id:'leaf',parentId:'sub',title:'Leaf',blocks:[{id:'body',type:'text',text:'keep me'}]},
    {id:'other',title:'Other',blocks:[]},
  ];
  const linked = [{...events[0],pageId:'leaf',blockId:'body'}];
  const seed = {...data,[keys.notionPages]:JSON.stringify(docs),[keys.events]:JSON.stringify(linked)};
  recordStorage(store.db).replace(seed,JSON.stringify(seed));
  const reads = [];
  const storage = recordStorage({...store.db,pageBlocks(id){
    reads.push(id);
    return store.db.pageBlocks(id);
  }},{lazyPages:true});
  const list = storage.pageList();
  const moved = reorderPage(list,'sub','other','before');
  storage.writeCollection(keys.notionPages,moved);
  assert.deepEqual(reads,['sub']);
  storage.writeCollection(keys.notionPages,deletePageTree(moved,'p'));
  const snapshot = createBackup(storage);
  assert.deepEqual(JSON.parse(snapshot.data[keys.notionPages]).map(p=>p.id).sort(),['leaf','other','sub']);
  storage.writeCollection(keys.notionPages,moved);
  storage.writeCollection(keys.notionPages,reorderPage(moved,'sub','p','inside'));
  const reopened = store.restart();
  const row = JSON.parse(reopened.getItem(keys.notionPages)).find(p=>p.id==='sub');
  assert.equal(row.parentId,'p');
  assert.deepEqual(row.values,docs[1].values);
  const file = JSON.stringify(snapshot);
  replaceData(reopened,parseBackup(file));
  store.restart();
  const restored = recordStorage(store.db,{lazyPages:true});
  const pagesById = new Map(restored.pageList().map(p=>[p.id,p]));
  assert.equal(pagesById.get('sub').parentId,null);
  assert.equal(pagesById.get('sub').favorite,true);
  assert.deepEqual(pagesById.get('sub').values,docs[1].values);
  assert.ok(linksTo(pagesById.get('sub'),'leaf'));
  assert.equal(pagesById.get('leaf').parentId,'sub');
  assert.deepEqual(pagesById.get('leaf').blocks,docs[2].blocks);
  assert.deepEqual(JSON.parse(restored.getItem(keys.events)),linked);
});

test('page move: failed lazy body read leaves hierarchy and contents intact for retry', t => {
  const store = fixture(t);
  recordStorage(store.db).replace(data,original);
  let fail = true;
  const storage = recordStorage({...store.db,pageBlocks(id){
    if (fail) throw Error('read failed');
    return store.db.pageBlocks(id);
  }},{lazyPages:true});
  const list = storage.pageList();
  const move = () => storage.writeCollection(keys.notionPages,reorderPage(list,'sub',null,'before'));
  assert.throws(move,/read failed/);
  assert.deepEqual(createBackup(storage).data,data);
  fail = false;
  move();
  const [child,parent] = JSON.parse(store.restart().getItem(keys.notionPages));
  assert.equal(child.id,'sub');
  assert.equal(child.parentId,null);
  assert.deepEqual(parent.blocks,pages[0].blocks);
});

const workRule={id:'match',categoryId:'work',name:'자동',enabled:true,field:'title',operator:'contains',
  matchMode:'any',keywords:['반복','회의'],excludeKeywords:[],targets:['local'],caseSensitive:false};
function classificationStore(t) {
  const store=fixture(t);
  const local=recordStorage(store.db);
  const categories=[...JSON.parse(data[keys.categories]),{id:'work',name:'업무',color:'#334455'}];
  local.replace({...data,[keys.categories]:JSON.stringify(categories),[keys.rules]:JSON.stringify([workRule]),
    [keys.rulesEnabled]:'true'},original);
  return {store,local,categories};
}

test('classification survives backups and rule deletion preserves the assigned category',t=>{
  const {store,local}=classificationStore(t);
  const auto={...events[0],categorySource:'auto',categoryRuleId:workRule.id,color:'work'};
  local.writeCollection(keys.events,[auto]);
  const backup=parseBackup(JSON.stringify(createBackup(store.restart())));
  assert.equal(backup[keys.rulesEnabled],'true');
  assert.deepEqual(JSON.parse(backup[keys.rules]),[workRule]);
  assert.deepEqual(JSON.parse(backup[keys.events]),[auto]);
  const reopened=store.restart();
  reopened.writeCollection(keys.rules,[]);
  const saved=JSON.parse(reopened.getItem(keys.events))[0];
  assert.equal(saved.color,'work');
  assert.equal(saved.categoryRuleId,null);
  replaceData(reopened,backup);
  const restored=store.restart();
  assert.deepEqual(createBackup(restored).data,backup);
  replaceData(restored,data);
  assert.equal(store.restart().getItem(keys.rules),null);
});

test('category deletion cascades only linked rules and preserves Outlook notes and completions',t=>{
  const {store,local,categories}=classificationStore(t);
  const extra={...workRule,id:'keep',categoryId:'violet',enabled:false};
  local.writeCollection(keys.rules,[workRule,extra,{...workRule,id:'copy'}]);
  const series=store.db.syncOutlook(snapshot).events.find(e=>e.recurrence);
  assert.equal(series.categorySource,'auto');
  assert.equal(series.categoryRuleId,'match');
  store.db.editOutlook({...series,note:'보존',occurrenceDate:'2026-12-01',done:true});
  local.writeCollection(keys.events,[{...events[0],categorySource:'auto',categoryRuleId:'match',color:'work'}]);
  local.writeCollection(keys.categories,categories.slice(0,1));
  const restarted=store.restart();
  assert.deepEqual(JSON.parse(restarted.getItem(keys.rules)),[extra]);
  const item=JSON.parse(restarted.getItem(keys.events))[0];
  assert.equal(item.color,'violet');
  assert.equal(item.categorySource,'default');
  assert.equal(item.categoryRuleId,null);
  const kept=store.db.syncOutlook(snapshot).events.find(e=>e.recurrence);
  assert.equal(kept.color,'violet');
  assert.equal(kept.note,'보존');
  assert.equal(kept.exceptions['2026-12-01'].done,true);
  assert.equal(kept.exceptions['2026-12-15'].deleted,true);
});

test('Outlook title changes re-evaluate only eligible items and protect manual default',t=>{
  const {store,local}=classificationStore(t);
  const first=store.db.syncOutlook(snapshot).events.find(e=>!e.recurrence);
  const next=structuredClone(snapshot);
  next.entries[0].title='회의';
  const get=()=>store.db.syncOutlook(next).events.find(e=>e.id===first.id);
  assert.equal(get().color,'work');
  store.db.editOutlook({...get(),color:'violet',categorySource:'manual',categoryRuleId:null});
  next.entries[0].title='회의 2';
  assert.equal(get().color,'violet');
  assert.throws(()=>local.writeClassification({[keys.events]:[]},[{id:first.id,color:'work',categoryRuleId:'match'}]));
  assert.deepEqual(JSON.parse(store.restart().getItem(keys.events)),events);
});

test('v2 migration keeps the original database and infers manual assignments',t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'moment-v2-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const file=path.join(temp,'moment.sqlite');
  const db=new DatabaseSync(file);
  for(const sql of ['schema-v2','outlook-events']) db.exec(fs.readFileSync(new URL('../../docs/development/features/'+sql+'.sql',import.meta.url),'utf8'));
  db.exec("INSERT INTO categories(id,name,color,position) VALUES('work','업무','#445566',1); INSERT INTO events(id,title,category_id,position) VALUES('legacy','old','work',0); PRAGMA user_version=2");
  db.close();
  const upgraded=openRecords(temp);
  upgraded.close();
  const read=new DatabaseSync(file);
  assert.equal(read.prepare("SELECT category_source FROM events WHERE id='legacy'").get().category_source,'manual');
  assert.equal(read.prepare('PRAGMA user_version').get().user_version,3);
  read.close();
  const copy=new DatabaseSync(path.join(temp,fs.readdirSync(temp).find(name=>name.startsWith('before-v3-'))));
  assert.equal(copy.prepare('PRAGMA user_version').get().user_version,2);
  copy.close();
});

test('bulk classification rolls back local writes when an Outlook item was manually pinned',t=>{
  const {store,local}=classificationStore(t);
  const series=store.db.syncOutlook(snapshot).events.find(e=>e.recurrence);
  store.db.editOutlook({...series,color:'violet',categorySource:'manual',categoryRuleId:null,note:'수동 보호'});
  const next={...events[0],color:'work',categorySource:'auto',categoryRuleId:'match'};
  const assignment={id:series.id,color:'work',categoryRuleId:'match'};
  assert.throws(()=>local.writeClassification({[keys.events]:[next]},[assignment]),/Classification changed/);
  assert.deepEqual(JSON.parse(local.getItem(keys.events)),events);
  assert.deepEqual(JSON.parse(store.restart().getItem(keys.events)),events);
  const saved=store.db.outlook().events.find(e=>e.id===series.id);
  assert.equal(saved.color,'violet');
  assert.equal(saved.note,'수동 보호');
});

test('bulk classification rejects a disabled rule and restores earlier changes in the batch',t=>{
  const {store,local}=classificationStore(t);
  const series=store.db.syncOutlook(snapshot).events.find(e=>e.recurrence);
  const disabled={...workRule,id:'disabled',enabled:false};
  const assignment={id:series.id,color:'work',categoryRuleId:'disabled'};
  assert.throws(()=>local.writeClassification({[keys.rules]:[disabled]},[assignment],false),/Classification changed/);
  assert.equal(store.restart().getItem(keys.rulesEnabled),'true');
  assert.deepEqual(JSON.parse(store.restart().getItem(keys.rules)),[workRule]);
  assert.equal(store.db.outlook().events.find(e=>e.id===series.id).categoryRuleId,'match');
});

test('older backups combine Outlook and calendar targets and retire location rules safely',t=>{
  const {local,store}=classificationStore(t);
  const backup=createBackup(local);
  backup.data[keys.rules]=JSON.stringify([{...workRule,targets:['outlook','local']},
    {...workRule,id:'place',targets:['outlook'],field:'location'}]);
  const restored=parseBackup(JSON.stringify(backup));
  replaceData(local,restored);
  const rules=JSON.parse(store.restart().getItem(keys.rules));
  assert.deepEqual(rules,[workRule,{...workRule,id:'place',enabled:false}]);
});

test('failed v3 upgrade leaves v2 usable and retries after the schema conflict is resolved',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'moment-upgrade-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'moment.sqlite');
  const old=new DatabaseSync(file);
  for(const name of ['schema-v2','outlook-events']) old.exec(fs.readFileSync(new URL('../../docs/development/features/'+name+'.sql',import.meta.url),'utf8'));
  old.exec("CREATE TRIGGER reset_category_source BEFORE DELETE ON categories BEGIN SELECT 1; END; PRAGMA user_version=2");
  old.close();
  assert.throws(()=>openRecords(dir),/already exists/);
  const check=new DatabaseSync(file);
  try {
    assert.equal(check.prepare('PRAGMA user_version').get().user_version,2);
    assert.equal(check.prepare("SELECT 1 FROM sqlite_schema WHERE name='category_rules'").get(),undefined);
    assert.equal(check.prepare("SELECT 1 FROM pragma_table_info('events') WHERE name='category_source'").get(),undefined);
    check.exec('DROP TRIGGER reset_category_source');
  } finally {check.close();}
  openRecords(dir).close();
  const final=new DatabaseSync(file);
  try {assert.equal(final.prepare('PRAGMA user_version').get().user_version,3);} finally {final.close();}
});

test('category visibility survives restart and backup while assignments and rules remain intact',t=>{
  const {local,store,categories}=classificationStore(t);
  const hidden=categories.map(c=>({...c,hidden:c.id==='work'}));
  const items=[{...events[0],color:'work',done:true}];
  local.writeClassification({[keys.categories]:hidden,[keys.events]:items},[]);
  const reopened=store.restart();
  const backup=parseBackup(JSON.stringify(createBackup(reopened)));
  assert.deepEqual(JSON.parse(backup[keys.categories]),hidden);
  reopened.writeCollection(keys.categories,categories);
  replaceData(reopened,backup);
  const restored=store.restart();
  assert.deepEqual(JSON.parse(restored.getItem(keys.categories)),hidden);
  assert.deepEqual(JSON.parse(restored.getItem(keys.events)),items);
  assert.deepEqual(JSON.parse(restored.getItem(keys.rules)),[workRule]);
});

test('shortcut groups and favorites round-trip, roll back invalid writes and clear on legacy restore',t=>{
  const {store,local}=classificationStore(t);
  const links=[{id:'default',name:'',collapsed:false,items:[]},{id:'work',name:'업무',collapsed:true,items:[
    {id:'web',name:'자료실',type:'url',target:'https://example.org/',icon:'🚀',color:'#19bc92',favorite:true},
    {id:'file',name:'보고서',type:'file',target:'C:\\Work\\보고서.pdf',icon:'note',color:'#49b89b',favorite:false}
  ]}];
  const encoded=JSON.stringify(links);
  local.setItem(keys.shortcuts,encoded);
  const backup=createBackup(store.restart());
  assert.equal(backup.data[keys.shortcuts],encoded);
  const unsafe=encoded.replace('https://','file://');
  assert.throws(()=>store.restart().setItem(keys.shortcuts,unsafe));
  assert.throws(()=>parseBackup(JSON.stringify({...backup,data:{...backup.data,[keys.shortcuts]:unsafe}})));
  assert.equal(store.restart().getItem(keys.shortcuts),encoded);
  const legacy=structuredClone(backup);
  delete legacy.data[keys.shortcuts];
  replaceData(store.restart(),parseBackup(JSON.stringify(legacy)));
  assert.equal(store.restart().getItem(keys.shortcuts),null);
  replaceData(store.restart(),parseBackup(JSON.stringify(backup)));
  assert.equal(store.restart().getItem(keys.shortcuts),encoded);
});

test('shortcut icon migration, restart, invalid backup rejection, restore and removal',t=>{
  const {store,local}=classificationStore(t);
  const item={id:'icon',name:'Portal',type:'url',target:'https://example.org',icon:'globe',color:'#112233',favorite:true};
  const encoded=()=>JSON.stringify([{id:'default',name:'',collapsed:false,items:[item]}]);
  local.setItem(keys.shortcuts,encoded());
  const file=path.join(store.dir,'moment.sqlite');
  const previous=new DatabaseSync(file);
  previous.exec('ALTER TABLE shortcuts DROP COLUMN custom_icon');
  previous.close();
  const migrated=store.restart();
  assert.equal(migrated.getItem(keys.shortcuts),encoded());
  item.customIcon='iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAAVklEQVR4nO3BMQEAAADCoPVPbQwfoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOBvAI8AAT4ZY7sAAAAASUVORK5CYII=';
  migrated.setItem(keys.shortcuts,encoded());
  const backup=createBackup(store.restart());
  assert.equal(backup.data[keys.shortcuts],encoded());
  const restored=parseBackup(JSON.stringify(backup));
  for(const broken of ['<svg/>',item.customIcon.slice(0,-8),item.customIcon.slice(0,81)+'B'+item.customIcon.slice(82),'A'.repeat(100004)]){
    const bad=encoded().replace(item.customIcon,broken);
    assert.throws(()=>parseBackup(JSON.stringify({...backup,data:{...backup.data,[keys.shortcuts]:bad}})));
    assert.throws(()=>store.restart().setItem(keys.shortcuts,bad));
  }
  const db=store.restart();
  db.removeItem(keys.shortcuts);
  replaceData(db,restored);
  const reopened=store.restart();
  assert.equal(reopened.getItem(keys.shortcuts),encoded());
  const remaining=JSON.parse(encoded());
  remaining[0].items=[];
  reopened.setItem(keys.shortcuts,JSON.stringify(remaining));
  const check=new DatabaseSync(file,{readOnly:true});
  try {
    assert.equal(check.prepare('SELECT count(*) AS n FROM shortcuts WHERE custom_icon IS NOT NULL').get().n,0);
  } finally { check.close(); }
  // The existing backup remains independent of later deletions.
  replaceData(reopened,parseBackup(JSON.stringify(backup)));
  assert.equal(reopened.getItem(keys.shortcuts),encoded());
  delete item.customIcon;
  reopened.setItem(keys.shortcuts,encoded());
  assert.equal(store.restart().getItem(keys.shortcuts),encoded());
});

test('independent favorite positions migrate, survive restart and restore, and reject invalid ranks',t=>{
  const {store,local}=classificationStore(t);
  const items=['a','b'].map(id=>({id,name:id,type:'url',target:'https://example.org',icon:'globe',color:'#112233',favorite:true}));
  const encode=()=>JSON.stringify([{id:'default',name:'',collapsed:false,items}]);
  local.setItem(keys.shortcuts,encode());
  const previous=new DatabaseSync(path.join(store.dir,'moment.sqlite'));
  previous.exec('ALTER TABLE shortcuts DROP COLUMN favorite_position');
  previous.close();
  const migrated=store.restart();
  assert.equal(migrated.getItem(keys.shortcuts),encode());
  items[0].favoritePosition=1;
  items[1].favoritePosition=0;
  migrated.setItem(keys.shortcuts,encode());
  const db=store.restart();
  assert.equal(db.getItem(keys.shortcuts),encode());
  const backup=createBackup(db);
  db.removeItem(keys.shortcuts);
  replaceData(db,parseBackup(JSON.stringify(backup)));
  assert.equal(store.restart().getItem(keys.shortcuts),encode());
  for(const invalid of [-1,0.5,'1']){
    items[0].favoritePosition=invalid;
    assert.throws(()=>parseBackup(JSON.stringify({...backup,data:{...backup.data,[keys.shortcuts]:encode()}})));
  }
});
