import test from 'node:test';
import assert from 'node:assert/strict';
import { groupChildren, reorderPage, copyPageTree, databaseRows, deletePageTree, insertChildPage, isNotionPages, loadNotionPages, makeBlock, makeDatabase, makeDatabasePage, removeDatabaseProperty, makePage, makeProperty, safeWebUrl, searchPages, timelineSpan, updatePage } from '../../../../src/renderer/features/notion/notionPages.mjs';
import { blockText, linkedPageId, toEditorBlocks } from '../../../../src/renderer/features/notion/notionContent.mjs';
import { splitMarkdownDocument } from '../../../../src/renderer/features/notion/notionMarkdown.mjs';

test('old notes keep their exact text, title and id when loaded into blocks', () => {
  const body = '첫 문단\n\n  들여쓰기  \n';
  const [page] = loadNotionPages([{ id: 'old', title: '기존 글', body }]);
  assert.equal(page.id, 'old');
  assert.equal(page.title, '기존 글');
  assert.equal(page.blocks[0].text, body);
  assert.equal(isNotionPages([page]), true);
});

test('loading an old backup returns trashed pages to their original place in the tree', () => {
  const parent = makePage();
  const child = makePage({ parentId: parent.id, blocks: [makeBlock('text', '기존 본문')] });
  const legacyPages = [{ ...child, trashed: true }, { ...parent, trashed: true }];

  assert.equal(isNotionPages(legacyPages), true);
  assert.deepEqual(loadNotionPages(legacyPages), [child, parent]);
});

test('deleting a page removes its whole subtree and preserves the rest of the tree', () => {
  const parent = makePage();
  const child = makePage({ parentId: parent.id });
  const grandchild = makePage({ parentId: child.id });
  const sibling = makePage({ parentId: parent.id });
  const unrelated = makePage();
  const pages = [grandchild, child, parent, sibling, unrelated];

  assert.deepEqual(deletePageTree(pages, child.id), [parent, sibling, unrelated]);
  assert.deepEqual(deletePageTree(pages, parent.id), [unrelated]);
  assert.equal(deletePageTree(pages, 'missing'), pages);
  assert.equal(isNotionPages(updatePage(pages, parent.id, { parentId: grandchild.id })), false);
  assert.equal(isNotionPages([child]), false);
});

test('duplicating a database copies its visible entries and remaps internal page links', () => {
  const parent = makePage({ title: '프로젝트', database: makeDatabase() });
  const [status] = parent.database.properties;
  const relation = makeProperty('연결된 프로젝트', 'relation');
  parent.database.properties.push(relation);
  const child = makePage({ parentId: parent.id, values: { [status.id]: '진행 중', [relation.id]: parent.id } });
  const linkedParent = { ...parent, blocks: [{ ...makeBlock('page'), targetId: child.id }] };
  const [root, entry] = copyPageTree([child, linkedParent], parent.id);
  assert.notEqual(root.id, parent.id);
  assert.notEqual(entry.id, child.id);
  assert.equal(root.title, '프로젝트 사본');
  assert.equal(entry.parentId, root.id);
  assert.equal(root.blocks[0].targetId, entry.id);
  assert.equal(entry.values[status.id], '진행 중');
  assert.equal(entry.values[relation.id], root.id);
  assert.equal(isNotionPages([root, entry]), true);
});

test('database filter, search and numeric sort combine without moving the saved entries', () => {
  const database = makeDatabase();
  const [status] = database.properties;
  const points = { id: 'points', name: '점수', type: 'number' };
  database.properties.push(points);
  const row = (title, score, state) => makePage({ title, values: { [points.id]: score, [status.id]: state } });
  const rows = [row('작업 A', '14', '완료'), row('작업 B', '3', '완료'), row('작업 C', '0', '예정'), row('메모', '1', '완료')];
  const selected = databaseRows({ ...database, query: '작업', statusFilter: '완료', sortBy: points.id }, rows);
  assert.deepEqual(selected.map((page) => page.title), ['작업 B', '작업 A']);
  assert.deepEqual(rows.map((page) => page.title), ['작업 A', '작업 B', '작업 C', '메모']);
  assert.equal(searchPages([makePage({ blocks: [makeBlock('quote', '찾을 문장')] })], '찾을 문장').length, 1);
});

test('timeline clips inclusive dates to the selected month', () => {
  const month = ['2026-12-01', '2026-12-31'];
  assert.deepEqual(timelineSpan('2026-11-27', '2026-12-03', ...month), { start: 0, end: 2 });
  assert.deepEqual(timelineSpan('2026-12-30', '2027-01-02', ...month), { start: 29, end: 30 });
  assert.deepEqual(timelineSpan('2026-12-05', '', ...month), { start: 4, end: 4 });
  assert.equal(timelineSpan('2026-11-02', '2026-11-30', ...month), null);
});

test('database search sees newly saved title, nested text and property values after caching', () => {
  const original = makePage({ title: '초안', values: { status: '예정' } });
  const database = { ...makeDatabase(), query: '초안 예정' };
  assert.deepEqual(databaseRows(database, [original]), [original]);
  const [edited] = updatePage([original], original.id, {
    title: '최종안', values: { status: '완료' },
    blocks: [{ id: 'heading', type: 'heading', props: { level: 2 }, content: [], children: [{
      id: 'note', type: 'paragraph', props: {}, content: [{ type: 'text', text: '승인 결과', styles: {} }], children: [],
    }] }],
  });
  assert.deepEqual(databaseRows(database, [edited]), []);
  assert.deepEqual(databaseRows({ ...database, query: '최종안 완료 승인' }, [edited]), [edited]);
});

test('Markdown title extraction leaves the remaining source intact and links use safe URLs', () => {
  const markdown = ['## 시작', '- [x] 끝난 일', '````', '```', 'code', '````'].join('\n');
  assert.deepEqual(splitMarkdownDocument('# 페이지\r\n' + markdown, 'backup.md'), { title: '페이지', markdown });
  assert.deepEqual(splitMarkdownDocument(markdown, 'backup.md'), { title: 'backup', markdown });
  assert.equal(safeWebUrl('javascript:alert(1)'), null);
  assert.equal(safeWebUrl('https://user:pass@example.com'), null);
  assert.equal(safeWebUrl('https://example.com/docs'), 'https://example.com/docs');
});

test('legacy inline marks, checked tasks, page links and toggle contents survive editor conversion', () => {
  const [paragraph, task, page, toggle] = toEditorBlocks([
    makeBlock('text', '첫 문장\n**굵게**\n'),
    { ...makeBlock('todo', '예전 할 일'), checked: true },
    { ...makeBlock('page'), targetId: 'existing-page' },
    makeBlock('toggle', '접기 제목\n예전 세부 본문'),
  ]);
  assert.equal(blockText(paragraph), '첫 문장\n굵게\n');
  assert.deepEqual(paragraph.content[1].styles, { bold: true });
  assert.equal(task.props.checked, true);
  assert.equal(linkedPageId(page), 'existing-page');
  assert.equal(blockText(toggle.children[0]), '예전 세부 본문');
});

test('creating a child appends a link and duplicating nested content remaps it', () => {
  const parent = makePage();
  const child = makePage({ parentId: parent.id, title: '하위 페이지' });
  const pages = insertChildPage([parent], parent.id, child);
  const link = pages[1].blocks.at(-1);
  assert.equal(isNotionPages(pages), true);
  assert.equal(linkedPageId(link), child.id);
  assert.equal(pages[0].parentId, parent.id);

  const nested = {
    ...parent,
    blocks: [{ id: 'container', type: 'paragraph', props: {}, content: [], children: [link] }],
  };
  const [copiedParent, copiedChild] = copyPageTree([child, nested], parent.id);
  assert.equal(linkedPageId(copiedParent.blocks[0].children[0]), copiedChild.id);
  const repeatedId = { ...nested, blocks: [...nested.blocks, link] };
  assert.equal(isNotionPages([child, repeatedId]), false);
});

test('reorder siblings in both directions, preserving subtrees and saved order', () => {
  const pages = loadNotionPages(['a','child','b','c','other'].map(id => ({
    id, title:id, body:id, parentId:['child','other'].includes(id) ? 'a' : null,
  })));
  const moved = reorderPage(pages, 'a', 'c', 'after');
  assert.deepEqual(moved.map(p=>p.id), ['b','child','c','a','other']);
  const reordered = reorderPage(moved, 'other', 'child', 'before');
  const restored = groupChildren(loadNotionPages(JSON.parse(JSON.stringify(reordered))));
  assert.deepEqual(restored.get(null).map(p=>p.id), ['b','c','a']);
  assert.deepEqual(restored.get('a').map(p=>p.id), ['other','child']);
  assert.deepEqual(reorderPage(moved,'a','b','before'),pages);
  assert.equal(moved[3],pages[0]);
});

test('invalid and unchanged moves preserve history and hierarchy', () => {
  const pages=[makePage(),makePage()];
  const [a,b]=pages;
  const child=makePage({parentId:a.id});
  pages.push(child);
  for (const [id,target,position] of [[a.id,b.id,'before'],[b.id,a.id,'after'],[a.id,a.id,'after'],
    [a.id,child.id,'before'],['missing',a.id,'after'],[b.id,'missing','before']]) {
    assert.equal(reorderPage(pages,id,target,position),pages);
  }
});

test('page emoji is optional, supports a single combined emoji and stays local to its page', () => {
  const pages = loadNotionPages([
    { id: 'p', title: '프로젝트', body: '본문', favorite: true },
    { id: 'c', parentId: 'p', title: '회의', body: '기록' },
  ]);
  assert.equal(pages[0].emoji, undefined);
  const parent = updatePage(pages, 'p', { emoji: '💡' });
  const both = updatePage(parent, 'c', { emoji: '👩🏽‍💻' });
  assert.equal(isNotionPages(both), true);
  assert.equal(searchPages(both, '프로젝트')[0].emoji, '💡');
  assert.equal(both[0].favorite, true);
  assert.equal(both[1].parentId, 'p');
  assert.deepEqual(both[1].blocks, pages[1].blocks);
  const reset = updatePage(both, 'p', { emoji: null });
  assert.equal(loadNotionPages(reset)[0].emoji, null);
  assert.equal(reset[1].emoji, '👩🏽‍💻');
  for (const emoji of ['text', '📝📌', '1', {}, 3]) {
    assert.equal(isNotionPages(updatePage(pages, 'c', { emoji })), false);
  }
});

test('database children link from the parent with independent default properties', () => {
  const parent = makePage({ title: '회의' });
  const child = makeDatabasePage(parent.id);
  const [db, updated] = insertChildPage([parent], parent.id, child);
  assert.equal(db.parentId, parent.id);
  assert.equal(linkedPageId(updated.blocks.at(-1)), db.id);
  assert.deepEqual(db.database.properties.map(p => p.type), ['status', 'date']);
  assert.equal(isNotionPages([db, updated]), true);
});

test('removing a property clears only its own rows, sort and active status filter', () => {
  const db = makeDatabasePage();
  const [status, date] = db.database.properties;
  db.database.sortBy = status.id;
  db.database.descending = true;
  db.database.statusFilter = '완료';
  const row = makePage({ parentId: db.id, values: { [status.id]: '예정', [date.id]: '2026-12-16' } });
  const other = makePage({ database: db.database });
  const unrelated = makePage({ parentId: other.id, values: row.values });
  const pages = [db, row, other, unrelated];
  assert.equal(removeDatabaseProperty(pages, db.id, 'missing'), pages);
  const [updated, entry, untouched, copy] = removeDatabaseProperty(pages, db.id, status.id);
  assert.deepEqual(updated.database.properties, [date]);
  assert.equal(updated.database.sortBy, '');
  assert.equal(updated.database.descending, false);
  assert.equal(updated.database.statusFilter, '');
  assert.deepEqual(entry.values, { [date.id]: '2026-12-16' });
  assert.equal(entry.blocks, row.blocks);
  assert.equal(untouched, other);
  assert.equal(copy, unrelated);
  assert.equal(row.values[status.id], '예정');
  const [kept] = removeDatabaseProperty(pages, db.id, date.id);
  assert.equal(kept.database.sortBy, status.id);
  assert.equal(kept.database.statusFilter, '완료');
});

test('move an only child and its branch to root, between parents and into a leaf', () => {
  const a = makePage(), b = makePage();
  const c = makePage({parentId:a.id, values:{status:'done'}});
  const d = makePage({parentId:c.id}), e = makePage({parentId:b.id});
  const pages = [a,c,d,b,e];
  const ids = (items, parent=null) => groupChildren(items).get(parent)?.map(p=>p.id);
  const root = reorderPage(pages,c.id,a.id,'after');
  assert.deepEqual(ids(root), [a.id,c.id,b.id]);
  assert.equal(c.parentId,a.id);
  assert.equal(root.find(p=>p.id===d.id), d);
  const nested = reorderPage(root,c.id,e.id,'before');
  assert.deepEqual(ids(nested,b.id),[c.id,e.id]);
  const restored = loadNotionPages(JSON.parse(JSON.stringify(reorderPage(nested,c.id,e.id,'inside'))),{strict:true});
  assert.deepEqual(ids(restored,e.id),[c.id]);
  assert.deepEqual(ids(restored,c.id),[d.id]);
  assert.deepEqual(restored.find(p=>p.id===c.id).values,c.values);
  assert.deepEqual(ids(reorderPage(restored,c.id,null,'before')),[c.id,a.id,b.id]);
  assert.deepEqual(ids(reorderPage(restored,c.id,null,'after')),[a.id,b.id,c.id]);
});

test('reject cycles, missing targets and redundant drops without adding undo history', () => {
  const a = makePage(), b = makePage({parentId:a.id}), c = makePage({parentId:b.id});
  const pages = [a,b,c];
  for (const position of ['inside','before','after']) {
    for (const target of [a.id,b.id,c.id,'missing']) {
      assert.equal(reorderPage(pages,a.id,target,position),pages);
    }
  }
  assert.equal(reorderPage(pages,b.id,a.id,'inside'),pages);
  assert.equal(reorderPage(pages,b.id,null,'inside'),pages);
  assert.equal(reorderPage(pages,a.id,null,'after'),pages);
});

test('page moves: every drop across an interleaved four-level tree preserves all other sibling orders', () => {
  const pages = loadNotionPages(['b','e','a','d','g','f','c','h'].map(id=>({
    id, title:'Same title', body:id, parentId:({b:'a',c:'a',d:'b',e:'d',g:'f',h:'f'})[id] ?? null,
  })));
  const children = (list,parent) => list.filter(p=>p.parentId===parent).map(p=>p.id);
  const ids = [null,...pages.map(p=>p.id)];
  for (const source of pages) for (const target of [null,...pages]) {
    for (const position of ['before','inside','after']) {
      const inside = position==='inside';
      const parent = inside ? target?.id : target?.parentId ?? null;
      const moved = reorderPage(pages,source.id,target?.id ?? null,position);
      const descendants = deletePageTree(pages,source.id);
      if (target===source || (inside && !target) || (parent && !descendants.some(p=>p.id===parent))) {
        assert.equal(moved,pages);
        continue;
      }
      assert.ok(isNotionPages(moved));
      assert.equal(moved.length,pages.length);
      for (const id of ids) {
        const expected = children(pages,id).filter(key=>key!==source.id);
        if (id===parent) {
          const index = inside ? 0 : target ? expected.indexOf(target.id)+Number(position==='after')
            : position==='before' ? 0 : expected.length;
          expected.splice(index,0,source.id);
        }
        assert.deepEqual(children(moved,id),expected);
      }
      for (const page of moved) {
        if (page.id===source.id) assert.deepEqual(page,{...source,parentId:parent});
        else assert.equal(page,pages.find(p=>p.id===page.id));
      }
    }
  }
});
