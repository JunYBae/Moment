import test from 'node:test';
import assert from 'node:assert/strict';
import { sidebarTree, visibleNodes } from '../../../../src/renderer/features/notion/sidebarTree.mjs';

const pages = Array.from({length:10000}, (_, i) => ({ id:'p' + i }));

test('sidebar renders a bounded window and retains the dragged row across a jump', () => {
  const rows = sidebarTree(new Map([[null,pages]]), new Set(), new Map());
  assert.equal(rows.at(-1).end, 10000);
  const window = visibleNodes(rows, [5000, 5030], 2);
  assert.equal(window.length, 33);
  assert.equal(window[0].page.id, 'p2');
  assert.equal(window[1].page.id, 'p4999');
  assert.equal(window.at(-1).page.id, 'p5030');
  assert.equal(visibleNodes(rows, [9980,10020], null).at(-1).page.id, 'p9999');
});

test('sidebar includes ancestors across the viewport and recomputes offsets after collapse', () => {
  const groups = new Map([[null,[{id:'parent'}, {id:'last'}]], ['parent',pages]]);
  const rows = sidebarTree(groups, new Set(), new Map());
  assert.equal(rows[1].start,10001);
  assert.deepEqual(visibleNodes(rows[0].children,[10001,10020],null), []);
  assert.equal(visibleNodes(rows[0].children,[10001,10020],20)[0].page.id,'p19');
  assert.equal(visibleNodes(rows,[9900,9910],null)[0].page.id,'parent');
  assert.equal(sidebarTree(groups,new Set(['parent']),new Map())[1].start,1);
});

test('database batches include an active page beyond the limit without duplication', () => {
  const groups = new Map([[null,[{id:'db',database:{}}]], ['db', pages]]);
  const read = limit => sidebarTree(groups, new Set(), new Map([['db',limit]]),'p75')[0].children;
  assert.equal(read(50)[50].page.id, 'p75');
  assert.equal(read(50)[51].more,100);
  assert.equal(read(100).length,101);
  assert.equal(read(100).filter(row => row.page.id === 'p75').length,1);
});
