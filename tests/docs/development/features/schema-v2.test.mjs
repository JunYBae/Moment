import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openRecords } from '../../../../src/electron/records.cjs';

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => {
    try {
      assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
      assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    } finally { db.close(); }
  });
  db.exec(readFileSync(new URL('../../../../docs/development/features/schema-v2.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../../../../docs/development/features/outlook-events.sql', import.meta.url), 'utf8'));
  db.exec(`
    INSERT INTO categories(id,name,color,position) VALUES('violet','기본','#abc',0);
    INSERT INTO pages(id,parent_id,title,position) VALUES
      ('a',NULL,'A',0),('b',NULL,'B',1),('r','a','row',2);
    INSERT INTO blocks(page_id,id,position,kind,content_json) VALUES('a','x',0,'todo','{}');
    INSERT INTO events(id,title,position,page_id,block_id) VALUES('e','task',0,'a','x');
  `);
  return db;
}

test('block references stay within a page and unlinking preserves tasks', t => {
  const db = fixture(t);
  assert.throws(() => db.exec("UPDATE events SET page_id='b'"), /FOREIGN KEY/);
  db.exec("UPDATE events SET block_id=NULL; DELETE FROM pages WHERE id='r'; DELETE FROM pages WHERE id='a'");
  assert.equal(db.prepare('SELECT page_id FROM events').get().page_id, null);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
});

test('cells must use the parent database and its own properties', t => {
  const db = fixture(t);
  db.exec(`
    INSERT INTO page_databases(page_id,view_kind) VALUES('a','table'),('b','board');
    INSERT INTO properties(database_id,id,name,kind,position) VALUES
      ('a','p','status','status',0),('b','q','other','text',0);
    INSERT INTO cells(database_id,row_page_id,property_id,value_text) VALUES('a','r','p','완료');
  `);
  assert.throws(() => db.exec("UPDATE cells SET property_id='q'"), /FOREIGN KEY/);
  assert.throws(() => db.exec("UPDATE cells SET database_id='b',property_id='q'"), /FOREIGN KEY/);
  db.exec("DELETE FROM properties WHERE database_id='a'");
  assert.equal(db.prepare('SELECT count(*) n FROM cells').get().n, 0);
  assert.ok(db.prepare("SELECT id FROM pages WHERE id='r'").get());
});

test('one override per original date, removed with the series', t => {
  const db = fixture(t);
  db.exec(`
    UPDATE events SET event_date='2026-12-01',all_day=1;
    INSERT INTO recurrence_rules(event_id,unit) VALUES('e','day');
    INSERT INTO event_exceptions VALUES('e','2026-12-02','{"date":null}');
  `);
  assert.throws(() => db.exec("INSERT INTO event_exceptions VALUES('e','2026-12-02','{}')"), /UNIQUE/);
  db.exec("DELETE FROM events");
  assert.equal(db.prepare('SELECT count(*) n FROM event_exceptions').get().n, 0);
});

function series(db) {
  db.exec(`
    UPDATE events SET event_date='2026-12-01',all_day=1;
    INSERT INTO recurrence_rules(event_id,unit,until_date) VALUES('e','week','2026-12-31');
    INSERT INTO event_exceptions VALUES('e','2026-12-08','{"date":null,"done":true}');
  `);
}

function tableWithRow(db) {
  db.exec(`
    INSERT INTO page_databases(page_id,view_kind) VALUES('a','table'),('b','board');
    INSERT INTO properties(database_id,id,name,kind,position) VALUES
      ('a','p','Done','checkbox',0),('a','q','Target','relation',1),('a','s','Note','text',2);
    INSERT INTO cells VALUES
      ('a','r','p',NULL,0,NULL),('a','r','q',NULL,NULL,'b'),('a','r','s','',NULL,NULL);
  `);
}

function rows(db, sql) {
  return db.prepare(sql).all().map(row => ({ ...row }));
}

test('delete a page tree without pre-unlinking, preserve unrelated tasks and exception data', t => {
  const db=fixture(t);
  series(db);
  tableWithRow(db);
  db.exec(`
    INSERT INTO blocks VALUES('a','y','x',1,'text','{}');
    INSERT INTO events(id,title,position,page_id) VALUES('f','other',1,'b');
    UPDATE event_exceptions SET patch_json=json_set(patch_json,'$.pageId','a','$.blockId','y');
  `);
  assert.throws(() => db.exec("DELETE FROM pages WHERE id='a'"), /FOREIGN KEY/);
  assert.equal(db.prepare('SELECT block_id FROM events WHERE id=?').get('e').block_id,'x');
  db.exec(`
    WITH RECURSIVE subtree(id) AS (
      SELECT 'a' UNION ALL SELECT p.id FROM pages p JOIN subtree s ON p.parent_id=s.id
    ) DELETE FROM pages WHERE id IN (SELECT id FROM subtree);
  `);
  assert.deepEqual(rows(db,'SELECT page_id,block_id FROM events ORDER BY id'),
    [{page_id:null,block_id:null},{page_id:'b',block_id:null}]);
  assert.deepEqual(rows(db,'SELECT page_id FROM page_databases'),[{page_id:'b'}]);
  for (const table of ['blocks','properties','cells']) {
    assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0);
  }
  assert.deepEqual(JSON.parse(db.prepare('SELECT patch_json FROM event_exceptions').get().patch_json),
    {date:null,done:true,pageId:null,blockId:null});
});

test('delete a block and retain page links, including overrides and same ID in a different page', t => {
  const db=fixture(t);
  series(db);
  db.exec(`
    INSERT INTO blocks VALUES('b','x',NULL,0,'text','{}');
    INSERT INTO events(id,title,position,page_id,block_id) VALUES('f','other',1,'b','x');
    UPDATE event_exceptions SET patch_json='{"pageId":"a","blockId":"x"}';
    DELETE FROM blocks WHERE page_id='a';
  `);
  assert.deepEqual(rows(db,'SELECT page_id,block_id FROM events ORDER BY id'),
    [{page_id:'a',block_id:null},{page_id:'b',block_id:'x'}]);
  assert.deepEqual(rows(db,'SELECT page_id,block_id FROM event_exceptions'),[{page_id:'a',block_id:null}]);
});

test('category changes include explicit overrides and protect the fallback even when unused', t => {
  const db=fixture(t);
  series(db);
  db.exec(`
    INSERT INTO categories(id,name,color,shape,position) VALUES('work','Work','#eee',NULL,1);
    UPDATE events SET category_id='work';
    UPDATE event_exceptions SET patch_json='{"color":"work","title":"check"}';
    INSERT INTO event_exceptions VALUES('e','2026-12-15','{"deleted":true}');
  `);
  assert.throws(()=>db.exec("DELETE FROM categories WHERE id='violet'"),/default category/);
  assert.throws(()=>db.exec("UPDATE categories SET id='moved' WHERE id='violet'"),/default category/);
  db.exec("DELETE FROM categories WHERE id='work'");
  assert.equal(db.prepare('SELECT category_id FROM events').get().category_id,'violet');
  assert.deepEqual(rows(db,'SELECT patch_json FROM event_exceptions ORDER BY original_date').map(r=>JSON.parse(r.patch_json)),
    [{color:'violet',title:'check'},{deleted:true}]);
  assert.throws(()=>db.exec(`UPDATE event_exceptions SET patch_json='{"color":"missing"}'`),/FOREIGN KEY/);
});

test('reject cycles on insert and reparent, allow child-first import and reordering', t=>{
  const db=fixture(t);
  assert.throws(()=>db.exec(`INSERT INTO pages(id,parent_id,title,position) VALUES
    ('u','v','U',3),('v','u','V',4)`),/pages cycle/);
  assert.throws(()=>db.exec(`INSERT INTO blocks VALUES
    ('a','m','n',1,'text','{}'),('a','n','m',2,'text','{}')`),/blocks cycle/);
  db.exec(`
    BEGIN;
    INSERT INTO pages(id,parent_id,title,position) VALUES('child','middle','Child',3);
    INSERT INTO pages(id,parent_id,title,position) VALUES('middle','r','Middle',4);
    INSERT INTO blocks VALUES('a','z','y',0,'text','{}'),('a','y','x',0,'text','{}');
    COMMIT;
  `);
  assert.throws(()=>db.exec("UPDATE pages SET parent_id='child' WHERE id='a'"),/pages cycle/);
  assert.throws(()=>db.exec("UPDATE blocks SET parent_block_id='z' WHERE id='x'"),/blocks cycle/);
  db.exec("UPDATE blocks SET parent_block_id=NULL,position=2 WHERE id='z'");
  assert.equal(db.prepare("SELECT position FROM blocks WHERE id='z'").get().position,2);
});

test('moves preserve false, empty text, relations and restore only matching property IDs', t=>{
  const db=fixture(t);
  tableWithRow(db);
  const initial=rows(db,'SELECT * FROM cells ORDER BY property_id');
  db.exec(`
    INSERT INTO properties(database_id,id,name,kind,position) VALUES('b','p','Check','checkbox',0);
    UPDATE pages SET parent_id=NULL WHERE id='r';
  `);
  assert.equal(rows(db,'SELECT * FROM cells WHERE database_id IS NOT NULL').length,0);
  assert.equal(rows(db,'SELECT * FROM cells WHERE database_id IS NULL').length,3);
  db.exec("UPDATE pages SET parent_id='b' WHERE id='r'");
  assert.deepEqual(rows(db,'SELECT database_id,property_id,value_bool FROM cells WHERE database_id IS NOT NULL'),
    [{database_id:'b',property_id:'p',value_bool:0}]);
  db.exec("UPDATE pages SET parent_id='a' WHERE id='r'");
  assert.deepEqual(rows(db,'SELECT * FROM cells ORDER BY property_id'),initial);
  assert.equal(rows(db,'SELECT * FROM cells WHERE database_id IS NULL').length,0);
});

test('incompatible moves and property changes roll back without losing values', t=>{
  const db=fixture(t);
  tableWithRow(db);
  db.exec("INSERT INTO properties(database_id,id,name,kind,position) VALUES('b','p','Note','text',0)");
  const initial=rows(db,'SELECT * FROM cells ORDER BY property_id');
  for (const sql of [
    "UPDATE pages SET parent_id='b' WHERE id='r'",
    "UPDATE properties SET kind='relation' WHERE database_id='a' AND id='p'",
    "UPDATE cells SET value_text='oops',value_bool=NULL WHERE property_id='p'",
    "UPDATE cells SET target_page_id=NULL,value_bool=1 WHERE property_id='q'"
  ]) assert.throws(()=>db.exec(sql),/FOREIGN KEY/);
  assert.deepEqual(rows(db,'SELECT * FROM cells ORDER BY property_id'),initial);
  assert.equal(rows(db,'SELECT * FROM cells WHERE database_id IS NULL').length,0);
  assert.equal(db.prepare("SELECT parent_id FROM pages WHERE id='r'").get().parent_id,'a');
});

test('deleting a target clears only its relations, including detached values', t=>{
  for(const detached of [true,false]){
    const db=fixture(t);
    tableWithRow(db);
    if(detached) db.exec("UPDATE pages SET parent_id=NULL WHERE id='r'");
    db.exec("DELETE FROM pages WHERE id='b'");
    if(detached) db.exec("UPDATE pages SET parent_id='a' WHERE id='r'");
    assert.deepEqual(rows(db,'SELECT property_id FROM cells ORDER BY property_id'),[{property_id:'p'},{property_id:'s'}]);
  }
});


test('validate calendar dates, time bounds and transitions between task, timed and all-day', t=>{
  const db=fixture(t);
  for(const change of [
    "due='2026-02-29'", "due='not-a-date'", "event_date='2026-02-30',all_day=1",
    "event_date='2026-01-01',start_time='25:00',end_time='26:00'",
    "event_date='2026-01-01',start_time='08:99',end_time='09:00'",
    "event_date='2026-01-01',start_time='09:00',end_time='09:00'",
    "event_date='2026-01-01',all_day=1,end_date='2025-12-31'"
  ]) assert.throws(()=>db.exec('UPDATE events SET '+change),/CHECK/);
  db.exec(`
    UPDATE events SET event_date='2028-02-29',start_time='00:00',end_time='23:59';
    UPDATE events SET all_day=1,start_time=NULL,end_time=NULL,end_date='2028-03-01';
    UPDATE events SET event_date=NULL,all_day=0,end_date=NULL,due='2028-02-29';
  `);
  assert.deepEqual(rows(db,'SELECT event_date,due FROM events'),[{event_date:null,due:'2028-02-29'}]);
});

test('series date edits validate in both directions and preserve overrides until rule removal', t=>{
  const db=fixture(t);
  assert.throws(()=>db.exec("INSERT INTO recurrence_rules(event_id,unit) VALUES('e','day')"),/series dates/);
  series(db);
  for(const statement of [
    "UPDATE recurrence_rules SET until_date='2026-11-30'",
    "UPDATE events SET event_date=NULL",
    "UPDATE events SET event_date='2027-01-01'",
    "UPDATE recurrence_rules SET weekdays_json='[1,7]'",
    "UPDATE recurrence_rules SET weekdays_json='[true]'",
    "UPDATE event_exceptions SET original_date='2026-02-29'",
    `UPDATE event_exceptions SET patch_json='{"date":"2026-02-29"}'`,
    `UPDATE event_exceptions SET patch_json='{"pageId":"b","blockId":"x"}'`
  ]) assert.throws(()=>db.exec(statement),/series dates|weekday|CHECK|FOREIGN KEY/);
  db.exec(`
    UPDATE recurrence_rules SET weekdays_json='[2,3]';
    UPDATE event_exceptions SET patch_json='{"date":"2026-12-12"}';
  `);
  assert.equal(db.prepare('SELECT original_date FROM event_exceptions').get().original_date,'2026-12-08');
  db.exec("DELETE FROM recurrence_rules; UPDATE events SET event_date=NULL,all_day=0");
  assert.equal(rows(db,'SELECT * FROM events').length,1);
  assert.equal(rows(db,'SELECT * FROM event_exceptions').length,0);
});

test('restore detached values when a matching property is added, reset sort on removal', t=>{
  const db=fixture(t);
  tableWithRow(db);
  db.exec("UPDATE pages SET parent_id='b' WHERE id='r'");
  assert.throws(()=>db.exec("INSERT INTO properties(database_id,id,name,kind,position,options_json) VALUES('b','p','Wrong','text',0,NULL)"),/FOREIGN KEY/);
  db.exec(`
    INSERT INTO properties(database_id,id,name,kind,position,options_json) VALUES('b','p','Restored','checkbox',0,NULL);
    UPDATE page_databases SET view_json='{"sortBy":"p","descending":true,"query":"abc"}' WHERE page_id='b';
    UPDATE properties SET name='Renamed' WHERE database_id='b';
  `);
  assert.deepEqual(rows(db,'SELECT value_bool FROM cells WHERE database_id IS NOT NULL'),[{value_bool:0}]);
  assert.throws(()=>db.exec("INSERT INTO cells VALUES(NULL,'r','p',NULL,1,NULL)"),/UNIQUE/);
  db.exec("DELETE FROM properties WHERE database_id='b'");
  assert.deepEqual(JSON.parse(db.prepare("SELECT view_json FROM page_databases WHERE page_id='b'").get().view_json),
    {sortBy:'',descending:false,query:'abc'});
  assert.equal(rows(db,'SELECT * FROM cells WHERE database_id IS NULL').length,2);
  db.exec("DELETE FROM pages WHERE id='r'");
  assert.equal(rows(db,'SELECT * FROM cells WHERE database_id IS NULL').length,0);
});

test('deferred validation failure rolls back a multi-table edit and allows retry',t=>{
  const db=fixture(t);
  tableWithRow(db);
  db.exec(`
    BEGIN IMMEDIATE;
    INSERT INTO settings VALUES('theme','dark');
    UPDATE pages SET parent_id=NULL WHERE id='r';
    DELETE FROM blocks;
    UPDATE events SET block_id='missing';
  `);
  assert.throws(()=>db.exec('COMMIT'), /FOREIGN KEY/);
  db.exec('ROLLBACK');
  assert.equal(rows(db,'SELECT * FROM cells').length,3);
  assert.equal(rows(db,'SELECT * FROM cells WHERE database_id IS NULL').length,0);
  assert.deepEqual(rows(db,'SELECT block_id FROM events'),[{block_id:'x'}]);
  assert.equal(rows(db,'SELECT * FROM settings').length,0);
  db.exec(`
    BEGIN IMMEDIATE;
    INSERT INTO settings VALUES('theme','dark');
    UPDATE settings SET value='light' WHERE key='theme';
    DELETE FROM blocks;
    COMMIT;
  `);
  assert.equal(db.prepare('SELECT value FROM settings').get().value,'light');
  assert.deepEqual(rows(db,'SELECT block_id FROM events'),[{block_id:null}]);
  db.exec("DELETE FROM settings WHERE key='theme'");
  assert.equal(rows(db,'SELECT * FROM settings').length,0);
});

test('trash and restore keep links, deleting a sorted database leaves its pages intact', t => {
  const db = fixture(t);
  tableWithRow(db);
  db.exec(`
    UPDATE page_databases SET view_json='{"sortBy":"p"}' WHERE page_id='a';
    UPDATE pages SET trashed=1 WHERE id='a';
    UPDATE pages SET trashed=0 WHERE id='a';
  `);
  assert.equal(rows(db, 'SELECT * FROM cells').length, 3);
  assert.deepEqual(rows(db, 'SELECT page_id,block_id FROM events'), [{page_id:'a',block_id:'x'}]);
  assert.throws(() => db.exec(`UPDATE page_databases SET view_json='{"sortBy":"missing"}'`), /FOREIGN KEY/);
  db.exec("DELETE FROM page_databases WHERE page_id='a'");
  assert.equal(rows(db, 'SELECT * FROM cells').length, 0);
  assert.equal(rows(db, 'SELECT * FROM properties').length, 0);
  assert.equal(rows(db, 'SELECT * FROM pages').length, 3);
  assert.deepEqual(rows(db, 'SELECT page_id FROM page_databases'), [{page_id:'b'}]);
});

test('Outlook cache distinguishes calendars and rejects malformed appointments', t => {
  const db = fixture(t);
  db.exec("INSERT INTO outlook_calendars(id,store_id,folder_id) VALUES(1,'a','b'),(2,'a','c')");
  const add = db.prepare(`INSERT INTO outlook_events
    (id,calendar_id,entry_id,title,event_date,end_date,all_day,recurrence_json,synced_at)
    VALUES(?,?,'same','회의',?,'2026-12-31',1,?,1)`);
  const insert = (id,calendar,date='2026-12-01',rule=null) => add.run(id,calendar,date,rule);
  insert('work',1);
  insert('shared',2);
  assert.throws(() => insert('other',1), /UNIQUE/);
  assert.throws(() => insert('other',3), /FOREIGN KEY/);
  db.exec('DELETE FROM outlook_events');
  assert.throws(() => insert('other',1,'2026-02-30'), /CHECK/);
  assert.throws(() => insert('other',1,undefined,'[]'), /CHECK/);
});

test('ERD tables, key labels and relationship counts match SQLite metadata', t => {
  const dir=mkdtempSync(join(tmpdir(),'moment-erd-'));
  let db;
  t.after(()=>{db?.close();rmSync(dir,{recursive:true,force:true});});
  const file=join(dir,'moment.sqlite');
  const base=new DatabaseSync(file);
  try {
    base.exec(readFileSync(new URL('../../../../docs/development/features/schema-v2.sql',import.meta.url),'utf8'));
    base.exec('PRAGMA user_version=2');
  } finally {base.close();}
  openRecords(dir).close();
  db=new DatabaseSync(file,{readOnly:true});
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,3);
  const doc = readFileSync(new URL('../../../../docs/development/features/erd-v3.md', import.meta.url), 'utf8');
  const tables = rows(db, "SELECT name FROM sqlite_schema WHERE type='table'").map(r => r.name);
  assert.ok(doc.includes(tables.length+'개 테이블'));
  const entities = [...doc.matchAll(/^  (\w+) \{\r?\n([^}]+)\}/gm)];
  assert.deepEqual([...new Set(entities.map(m => m[1]))].sort(), tables.sort());
  const relationships = [];
  for (const name of tables) {
    const columns = db.prepare('SELECT * FROM pragma_table_xinfo(?)').all(name);
    const keys = db.prepare('SELECT * FROM pragma_foreign_key_list(?)').all(name);
    for (const key of keys.filter(k => k.seq === 0)) relationships.push(key.table + '>' + name);
    const body = entities.find(m => m[1] === name)[2];
    for (const column of columns) {
      const fk = keys.some(k => k.from === column.name);
      if (!column.pk && !fk) continue;
      const labels = [column.pk && 'PK', fk && 'FK'].filter(Boolean).join(',');
      assert.ok(body.split(/\r?\n/).some(line =>
        line.trim() === [column.type,column.name,labels].join(' ')), name + '.' + column.name);
    }
  }
  const edges = [...doc.matchAll(/^  (\w+) \S+--\S+ (\w+) :/gm)].map(m => m[1] + '>' + m[2]);
  assert.deepEqual(edges.sort(), relationships.sort());
});
