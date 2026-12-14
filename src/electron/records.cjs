const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

// A row key is a JSON path. Values and identifiers never become SQL.
function openRecords(directory) {
  fs.mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(path.join(directory, 'moment.sqlite'));
  try {
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version > 1) throw new Error('Unsupported database version');
    db.exec(`
      PRAGMA busy_timeout = 3000;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS records (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      ) WITHOUT ROWID;
    `);
    const put = db.prepare('INSERT INTO records VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    const remove = db.prepare('DELETE FROM records WHERE key=?');
    const initialized = () => db.prepare('PRAGMA user_version').get().user_version === 1;
    const list = db.prepare('SELECT key, value FROM records');
    function commit({ changes, original }) {
      if (!Array.isArray(changes)) throw new TypeError('Invalid changes');
      db.exec('BEGIN IMMEDIATE');
      try {
        if (!initialized()) {
          if (typeof original !== 'string') throw new Error('Missing migration backup');
          // Keep the pre-migration snapshot independent of the live database.
          const filename = path.join(directory, 'before-sqlite.json');
          if (!fs.existsSync(filename)) {
            const tmp = filename + '.tmp';
            fs.writeFileSync(tmp, original, { encoding: 'utf8', flush: true, mode: 0o600 });
            fs.renameSync(tmp, filename);
          }
          db.exec('PRAGMA user_version = 1');
        } else if (original !== undefined) {
          throw new Error('Database already initialized');
        }
        for (const [key, value] of changes) {
          const fields = JSON.parse(key);
          if (!Array.isArray(fields) || !fields.length || fields.length > 4 ||
              fields.some(field => typeof field !== 'string') || !fields[0].startsWith('moment.')) {
            throw new TypeError('Invalid record key');
          }
          if (value === null) remove.run(key);
          else if (typeof value === 'string') put.run(key, value);
          else throw new TypeError('Invalid record value');
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
    return {
      load: () => initialized() ? list.all().map(row => [row.key, row.value]) : null,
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
