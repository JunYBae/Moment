import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { library } from './library.cjs';
import { openRecords, registerRecords } from './records.cjs';
import { recordStorage } from '../renderer/shared/records.mjs';
import { STORAGE_KEYS as keys } from '../renderer/shared/storageKeys.mjs';
import { createBackup, parseBackup, replaceData } from '../renderer/features/settings/backup.mjs';
import { loadNotionPages, searchPages } from '../renderer/features/notion/notionPages.mjs';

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
