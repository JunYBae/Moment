// Run with Node 24. Uses synthetic records and a disposable profile.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openRecords } from '../src/electron/records.cjs';
import { recordStorage } from '../src/renderer/shared/records.mjs';
import { STORAGE_KEYS } from '../src/renderer/shared/storageKeys.mjs';
import { searchPages } from '../src/renderer/features/notion/notionPages.mjs';
import { DatabaseSync } from 'node:sqlite';

const dir = mkdtempSync(join(tmpdir(), 'moment-bench-'));
const db = openRecords(dir);
const fts = new DatabaseSync(':memory:');
const key = STORAGE_KEYS.notionPages;
let pages = Array.from({ length: 3000 }, (_, i) => ({
  id: String(i), title: '노트 ' + i, values: {},
  blocks: [{ id: 'b', type: 'text', text: (i % 10 ? '독서 모임 ' : '주간 회의 ') + '기록 '.repeat(80) }],
}));

function median(fn) {
  const samples = [];
  for (let i = 0; i < 21; i++) {
    const start = performance.now();
    fn(i);
    samples.push(performance.now() - start);
  }
  return samples.sort((a,b) => a-b)[10].toFixed(2);
}

try {
  const store = recordStorage(db);
  const data = { [key]: JSON.stringify(pages) };
  store.replace(data, JSON.stringify(data));
  console.log('Pages', pages.length, 'JSON bytes', Buffer.byteLength(data[key]));
  console.log('Full JSON encode only (ms)', median(() => JSON.stringify(pages)));
  console.log('One page edit + SQLite commit, excluding IPC (ms)', median(i => {
    pages = [...pages];
    pages[0] = { ...pages[0], title: '수정 ' + i };
    store.writeCollection(key, pages);
  }));
  fts.exec('CREATE VIRTUAL TABLE notes USING fts5(body)');
  const add = fts.prepare('INSERT INTO notes VALUES (?)');
  for (const page of pages) add.run(page.blocks[0].text);
  const query = fts.prepare('SELECT rowid FROM notes WHERE notes MATCH ?');
  for (const term of ['회의', '회', '주간']) {
    const search = () => searchPages(pages, term);
    const indexed = () => query.all(term);
    console.log(term, 'substring hits/ms', search().length, median(search),
      'FTS5 body hits/ms', indexed().length, median(indexed));
  }
} finally {
  db.close();
  fts.close();
  rmSync(dir, { recursive: true, force: true });
}
