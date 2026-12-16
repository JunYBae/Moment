import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { library } from './library.cjs';
import { openRecords, registerRecords } from './records.cjs';
import { recordStorage } from '../renderer/shared/records.mjs';
import { STORAGE_KEYS as keys } from '../renderer/shared/storageKeys.mjs';
import { createBackup, parseBackup, replaceData } from '../renderer/features/settings/backup.mjs';
import { loadNotionPages, searchPages, removeDatabaseProperty } from '../renderer/features/notion/notionPages.mjs';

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
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,2);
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
