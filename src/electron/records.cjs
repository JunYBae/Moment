const { DatabaseSync } = require('node:sqlite');
const { isDeepStrictEqual } = require('node:util');
const path = require('node:path');
const fs = require('node:fs');
const { readRows, blockTree } = require('./record-codec.cjs');
const { recordWriter } = require('./record-writer.cjs');
const outlook = require('./outlook.cjs');

function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    fn();
    db.exec('COMMIT');
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

function replaceRows(db, rows, write) {
  db.exec(`
    DELETE FROM outlook_calendars;
    DELETE FROM events;
    DELETE FROM category_rules;
    DELETE FROM pages;
    DELETE FROM categories WHERE id<>'violet';
    DELETE FROM shortcut_groups;
    DELETE FROM settings;
    INSERT INTO categories(id,name,color,position) VALUES('violet','기본','#d58be9',0)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, color=excluded.color, shape=NULL, position=0, extra_json='{}';
  `);
  write(rows);
  const expected = new Map(rows.filter(([,value]) => value !== null));
  if (!isDeepStrictEqual(new Map(readRows(db)), expected)) throw new Error('Migration round trip failed');
  if (db.prepare('PRAGMA foreign_key_check').get() ||
      db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') {
    throw new Error('Migration integrity check failed');
  }
}

function ensureOutlookColumns(db) {
  if (db.prepare("SELECT 1 FROM pragma_table_info('outlook_settings') WHERE name='category_source'").get()) return;
  db.exec(`ALTER TABLE outlook_settings ADD COLUMN category_source TEXT NOT NULL DEFAULT 'default' CHECK(category_source IN ('default','manual','auto'));
    ALTER TABLE outlook_settings ADD COLUMN category_rule_id TEXT REFERENCES category_rules(id) ON DELETE SET NULL;
    UPDATE outlook_settings SET category_source='manual' WHERE category_id<>'violet';`);
}

function installRules(db) {
  db.exec(fs.readFileSync(path.join(__dirname,'../../docs/development/features/category-rules.sql'),'utf8'));
  ensureOutlookColumns(db);
  if (db.prepare('PRAGMA foreign_key_check').get() || db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok') throw Error('Classification migration failed');
  db.exec('PRAGMA user_version=3');
}

function ensureOutlookCache(db) {
  const schema = path.join(__dirname, '../../docs/development/features/outlook-events.sql');
  const sql = fs.readFileSync(schema, 'utf8');
  const legacy = db.prepare("SELECT 1 FROM pragma_table_info('outlook_events') WHERE name='event_json'").get();
  if (!legacy) return db.exec(sql);
  // Upgrade the experimental JSON cache atomically. Leave the original intact on failure.
  transaction(db, () => {
    const exists = name => db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name);
    const rows = db.prepare('SELECT * FROM outlook_events').all();
    const settings = exists('outlook_settings') ? db.prepare('SELECT * FROM outlook_settings').all() : [];
    const calendar = exists('outlook_calendar') && db.prepare('SELECT * FROM outlook_calendar').get();
    db.exec('DROP TABLE IF EXISTS outlook_settings; DROP TABLE outlook_events; DROP TABLE IF EXISTS outlook_calendar;');
    db.exec(sql);
    if (version(db)===3) ensureOutlookColumns(db);
    const calendars = new Map();
    for (const row of [...rows, ...(calendar ? [calendar] : [])]) {
      const key = JSON.stringify([row.store_id,row.folder_id]);
      if (!calendars.has(key)) calendars.set(key,db.prepare('INSERT INTO outlook_calendars(store_id,folder_id,sync_interval) VALUES(?,?,0) RETURNING id').get(row.store_id,row.folder_id).id);
      if (!row.entry_id) continue;
      const event = JSON.parse(row.event_json);
      const id = 'outlook-' + require('node:crypto').randomUUID();
      db.prepare('INSERT INTO outlook_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
        id,calendars.get(key),row.entry_id,null,event.title,event.location || null,event.date,event.endDate || event.date,
        Number(!!event.allDay),event.start || null,event.end || null,JSON.stringify(event.recurrence) ?? null,
        JSON.stringify(event.exceptions) ?? null,row.source_recurrence_json,null,row.synced_at);
      const s = settings.find(v=>v.store_id===row.store_id && v.folder_id===row.folder_id && v.entry_id===row.entry_id);
      if (s) {
        const details = JSON.parse(s.details_json);
        outlook.editOutlook(db,{...details,id,color:s.category_id,pageId:s.page_id},version(db)!==3);
        for (const date of Object.keys(details.completed || {})) {
          db.prepare('INSERT INTO outlook_occurrences VALUES(?,?,?)').run(id,date,Date.now());
        }
      }
    }
    if (db.prepare('PRAGMA foreign_key_check').get()) throw Error('Outlook migration failed');
  });
}

function installShortcuts(db) {
  db.exec(fs.readFileSync(path.join(__dirname,'../../docs/development/features/shortcuts.sql'),'utf8'));
  const columns=new Set(db.prepare('PRAGMA table_info(shortcuts)').all().map(c=>c.name));
  if (!columns.has('favorite_position')) {
    db.exec('ALTER TABLE shortcuts ADD COLUMN favorite_position INTEGER CHECK(favorite_position >= 0)');
  }
  if (!columns.has('custom_icon')) {
    db.exec('ALTER TABLE shortcuts ADD COLUMN custom_icon TEXT');
  }
}

function install(db, rows) {
  const schema = path.join(__dirname, '../../docs/development/features/schema-v2.sql');
  db.exec(fs.readFileSync(schema, 'utf8'));
  ensureOutlookCache(db);
  installRules(db);
  installShortcuts(db);
  replaceRows(db, rows, recordWriter(db));
  db.exec('DROP TABLE IF EXISTS records;');
}

function version(db) {
  return db.prepare('PRAGMA user_version').get().user_version;
}

function migrate(db, filename) {
  // A separate reader sees the committed WAL snapshot under our write lock.
  // Never overwrite the previous good backup on a later migration attempt.
  transaction(db, () => {
    if (version(db) !== 1) throw new Error('Database changed during migration');
    const rows = db.prepare('SELECT key,value FROM records').all().map(r => [r.key,r.value]);
    const reader = new DatabaseSync(filename, { readOnly:true });
    try {
      reader.prepare('VACUUM INTO ?').run(path.join(path.dirname(filename),'before-v2-' + Date.now() + '.sqlite'));
    } finally {
      reader.close();
    }
    install(db, rows);
  });
}

function readIndex(db) {
  if (version(db) === 0) return null;
  const links = db.prepare(`SELECT page_id, CASE kind
    WHEN 'workspacePage' THEN json_extract(content_json,'$.extra.props.targetId')
    ELSE json_extract(content_json,'$.extra.targetId') END AS target
    FROM blocks WHERE kind IN ('workspacePage','page')`).all();
  const checks = db.prepare(`SELECT b.page_id,b.id,coalesce(
    json_extract(b.content_json,'$.extra.props.checked'),json_extract(b.content_json,'$.extra.checked'),0) AS done
    FROM events e CROSS JOIN blocks b ON b.page_id=e.page_id AND b.id=e.block_id
    WHERE b.kind IN ('todo','checkListItem')`).all();
  return {rows:readRows(db,true),links,checks};
}

function pageBlocks(db, id) {
  if (typeof id !== 'string' || !id) throw new TypeError('Invalid page ID');
  const page = db.prepare("SELECT json_extract(extra_json,'$.extra.body') AS body FROM pages WHERE id=?").get(id);
  if (!page) throw new Error('Missing page');
  const rows = db.prepare('SELECT * FROM blocks WHERE page_id=? ORDER BY position').all(id);
  if (!rows.length && typeof page.body === 'string') return [{id:'original-text',type:'text',text:page.body}];
  return [...blockTree(rows).values()];
}

// Search and gallery previews need text from multiple pages, never editor JSON over IPC.
function pageText(db, ids, preview) {
  if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string')) throw new TypeError('Invalid page IDs');
  const { blockText, walkBlocks } = require('../renderer/features/notion/notionContent.mjs');
  const rows = db.prepare(`SELECT * FROM blocks WHERE page_id IN (SELECT value FROM json_each(?))
    ORDER BY page_id,position`).iterate(JSON.stringify(ids));
  const result = [];
  let group = [];
  function flush() {
    if (!group.length) return;
    const blocks = [...blockTree(group).values()];
    const text = preview ? blocks.map(blockText).find(value => value.trim()) : Array.from(walkBlocks(blocks),blockText).join(' ');
    result.push([group[0].page_id, text || '']);
    group = [];
  }
  for (const row of rows) {
    if (group.length && group[0].page_id !== row.page_id) flush();
    group.push(row);
  }
  flush();
  for (const row of db.prepare(`SELECT id,json_extract(extra_json,'$.extra.body') AS body FROM pages
    WHERE id IN (SELECT value FROM json_each(?)) AND json_type(extra_json,'$.extra.body')='text'`).iterate(JSON.stringify(ids))) {
    result.push([row.id,row.body]);
  }
  return result;
}

function openRecords(directory) {
  fs.mkdirSync(directory, { recursive:true });
  const filename = path.join(directory,'moment.sqlite');
  const db = new DatabaseSync(filename);
  try {
    if (![0,1,2,3].includes(version(db))) throw new Error('Unsupported database version');
    if (version(db) === 0 && db.prepare("SELECT 1 FROM sqlite_schema WHERE name='records'").get() &&
        db.prepare('SELECT 1 FROM records LIMIT 1').get()) throw new Error('Unversioned records');
    db.exec('PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL');
    if (version(db) === 1) migrate(db,filename);
    else if (version(db) >= 2) {
      if (version(db)===2) {
        db.prepare('VACUUM INTO ?').run(path.join(directory,'before-v3-'+Date.now()+'.sqlite'));
        ensureOutlookCache(db);
        transaction(db,()=>installRules(db));
      } else {
        ensureOutlookCache(db);
        ensureOutlookColumns(db);
      }
      // Older v2 profiles predate the partial index in schema-v2.sql.
      db.exec("CREATE INDEX IF NOT EXISTS blocks_page_links ON blocks(kind) WHERE kind IN ('workspacePage','page');");
    }
    if (version(db)===3) transaction(db,()=>installShortcuts(db));
    const write = recordWriter(db);
    function commit({ changes, original, replaceAll, outlookCategories }) {
      if (!Array.isArray(changes)) throw new TypeError('Invalid changes');
      transaction(db, () => {
        if (version(db) === 0) {
          if (typeof original !== 'string') throw new Error('Missing migration backup');
          const backup = path.join(directory, 'before-sqlite.json');
          if (!fs.existsSync(backup)) {
            fs.writeFileSync(backup+'.tmp',original,{encoding:'utf8',flush:true,mode:0o600});
            fs.renameSync(backup+'.tmp',backup);
          }
          install(db,changes);
        } else {
          if (version(db) !== 3 || original !== undefined) throw new Error('Unexpected database version');
          if (replaceAll) replaceRows(db, changes, write);
          else write(changes);
          if (outlookCategories) outlook.applyCategories(db,outlookCategories);
        }
      });
    }
    return {
      loadIndex: () => readIndex(db),
      pageBlocks: id => pageBlocks(db,id),
      pageText: (ids, preview) => pageText(db,ids,preview),
      load: () => version(db) === 0 ? null : readRows(db),
      outlook: () => version(db) === 0 ? { connected:false, events:[] } : outlook.loadOutlook(db),
      syncOutlook(snapshot) {
        transaction(db, () => outlook.syncCalendar(db,snapshot));
        return outlook.loadOutlook(db);
      },
      outlookInterval(minutes) {
        db.prepare('UPDATE outlook_calendars SET sync_interval=?').run(minutes);
        return outlook.loadOutlook(db);
      },
      editOutlook(event) {
        transaction(db, () => outlook.editOutlook(db,event));
        return outlook.loadOutlook(db);
      },
      disconnectOutlook() {
        transaction(db, () => db.exec('DELETE FROM outlook_calendars;'));
        return outlook.loadOutlook(db);
      },
      commit,
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

function registerRecords({ ipcMain, app, isMainFrame }) {
  let records;
  let syncing = false;
  // Preserve synchronous save/undo semantics. Only the main frame can send deltas.
  ipcMain.on('records:sync', (event, action, payload) => {
    try {
      if (!isMainFrame(event)) throw new Error('Invalid sender');
      records ??= openRecords(app.getPath('userData'));
      if (action === 'load') event.returnValue = { ok: true, rows: records.load() };
      else if (action === 'loadIndex') event.returnValue = { ok:true, rows:records.loadIndex() };
      else if (action === 'pageBlocks') event.returnValue = { ok:true, rows:records.pageBlocks(payload) };
      else if (action === 'pageText') event.returnValue = { ok:true, rows:records.pageText(payload.ids,payload.preview) };
      else if (action === 'outlook') event.returnValue = { ok:true, rows:records.outlook() };
      else if (action === 'outlookInterval') event.returnValue = { ok:true, rows:records.outlookInterval(payload) };
      else if (action === 'editOutlook') event.returnValue = { ok:true, rows:records.editOutlook(payload) };
      else if (action === 'disconnectOutlook' && !syncing) event.returnValue = { ok:true, rows:records.disconnectOutlook() };
      else if (action === 'commit') {
        if (syncing && payload.replaceAll) throw Error('Sync in progress');
        records.commit(payload);
        event.returnValue = { ok: true };
      } else throw new Error('Invalid storage operation');
    } catch (error) {
      console.error('Moment storage failure:', error.code || error.name);
      event.returnValue = { ok: false };
    }
  });
  app.once('will-quit', () => records?.close());
  return async function syncOutlook() {
    if (syncing || !records) throw Error('Storage unavailable');
    syncing = true;
    try {
      return records.syncOutlook(await outlook.readCalendar());
    } catch {
      // COM errors can contain personal calendar data.
      throw Error('Outlook read failed');
    } finally { syncing = false; }
  };
}

module.exports = { openRecords, registerRecords };
