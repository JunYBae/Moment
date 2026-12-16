const { DatabaseSync } = require('node:sqlite');
const { isDeepStrictEqual } = require('node:util');
const path = require('node:path');
const fs = require('node:fs');
const { readRows } = require('./record-codec.cjs');
const { recordWriter } = require('./record-writer.cjs');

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
    DELETE FROM events;
    DELETE FROM pages;
    DELETE FROM categories WHERE id<>'violet';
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

function install(db, rows) {
  const schema = path.join(__dirname, '../../docs/development/features/schema-v2.sql');
  db.exec(fs.readFileSync(schema, 'utf8'));
  replaceRows(db, rows, recordWriter(db));
  db.exec('DROP TABLE IF EXISTS records; PRAGMA user_version=2');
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

function openRecords(directory) {
  fs.mkdirSync(directory, { recursive:true });
  const filename = path.join(directory,'moment.sqlite');
  const db = new DatabaseSync(filename);
  try {
    if (![0,1,2].includes(version(db))) throw new Error('Unsupported database version');
    if (version(db) === 0 && db.prepare("SELECT 1 FROM sqlite_schema WHERE name='records'").get() &&
        db.prepare('SELECT 1 FROM records LIMIT 1').get()) throw new Error('Unversioned records');
    db.exec('PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL');
    if (version(db) === 1) migrate(db,filename);
    const write = recordWriter(db);
    function commit({ changes, original, replaceAll }) {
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
          if (version(db) !== 2 || original !== undefined) throw new Error('Unexpected database version');
          if (replaceAll) replaceRows(db, changes, write);
          else write(changes);
        }
      });
    }
    return {
      load: () => version(db) === 0 ? null : readRows(db),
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
  // Preserve synchronous save/undo semantics. Only the main frame can send deltas.
  ipcMain.on('records:sync', (event, action, payload) => {
    try {
      if (!isMainFrame(event)) throw new Error('Invalid sender');
      records ??= openRecords(app.getPath('userData'));
      if (action === 'load') event.returnValue = { ok: true, rows: records.load() };
      else if (action === 'commit') {
        records.commit(payload);
        event.returnValue = { ok: true };
      } else throw new Error('Invalid storage operation');
    } catch (error) {
      console.error('Moment storage failure:', error.code || error.name);
      event.returnValue = { ok: false };
    }
  });
  app.once('will-quit', () => records?.close());
}

module.exports = { openRecords, registerRecords };
