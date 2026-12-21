import test from 'node:test';
import assert from 'node:assert/strict';
import { documentHeadings, toEditorBlocks } from '../../../../src/renderer/features/notion/notionContent.mjs';
import { insertAtPosition, clipboardImages, splitInline } from '../../../../src/renderer/features/notion/calloutImages.mjs';
import { copyPageTree, isNotionPages, makePage } from '../../../../src/renderer/features/notion/notionPages.mjs';

const text = value => ({ type: 'text', text: value, styles: { bold: true } });
const heading = (id, level, title) => ({ id, type: 'heading', props: { level }, content: [text(title)], children: [] });
const callout = () => ({ id:'box', type:'workspaceCallout', props:{}, content:[text('설명')], children:[] });

test('outline follows document order and heading levels, including nested and linked titles', () => {
  const parent = heading('a',1,'같은 제목');
  const child = heading('b',2,'검토');
  child.content.push({ type:'link', href:'https://example.org', content:[text(' 일정')] });
  parent.children = [child, heading('c',3,'참고')];
  const blocks = [parent,heading('d',4,'제외'),heading('e',2,'   '),{ id:'legacy',type:'h1',text:'같은 제목' }];
  assert.deepEqual(documentHeadings(blocks), [
    {id:'a',level:1,title:'같은 제목'}, {id:'b',level:2,title:'검토 일정'},
    {id:'c',level:3,title:'참고'}, {id:'legacy',level:1,title:'같은 제목'},
  ]);
  parent.children = [heading('c',2,'변경'),heading('new',3,'추가')];
  assert.deepEqual(documentHeadings([parent]).map(h=>h.title), ['같은 제목','변경','추가']);
});

function mockEditor(box) {
  return {
    isEditable: true,
    getBlock: id => id === box.id ? box : undefined,
    transact: fn => fn(),
    updateBlock(id, change) { assert.equal(id, box.id); Object.assign(box, change); },
    setTextCursorPosition(id) { this.cursor = id; },
  };
}

test('image paste splits at the caret and keeps the rest of the callout in order', () => {
  const box = callout();
  const editor = mockEditor(box);
  const old = { id:'existing', type:'image', props:{url:'old'}, children:[] };
  box.children = [old];
  const position = { parentId:box.id, id:box.id, offset:1 };
  const id = insertAtPosition(editor,position,[{url:'one'},{url:'two'}]);
  assert.equal(box.children[0].id,id);
  assert.deepEqual(box.content,[text('설')]);
  assert.deepEqual(box.children.map(b => b.props?.url),['one','two',undefined,'old']);
  const tail = box.children[2];
  assert.deepEqual(tail.content,[text('명')]);
  assert.equal(editor.cursor,tail.id);
  tail.children = [];
  insertAtPosition(editor,{...position,id:tail.id,offset:0},[{url:'three'}]);
  assert.deepEqual(box.children.map(b => b.props?.url),['one','two','three',undefined,'old']);
  assert.deepEqual(box.children[3].content,[text('명')]);
});

test('a split within a link retains the target and surrounding styles on both sides', () => {
  const link = {type:'link',href:'https://example.org',content:[text('참고자료')]};
  const [before, after] = splitInline([text('📌'),link,text(' 끝')],4);
  assert.deepEqual(before,[text('📌'),{...link,content:[text('참고')]}]);
  assert.deepEqual(after,[{...link,content:[text('자료')]},text(' 끝')]);
});

test('Enter splits the first line without moving images or modifying stale callouts', () => {
  const box = callout();
  const editor = mockEditor(box);
  const position = { parentId:box.id,id:box.id,offset:2 };
  insertAtPosition(editor,position,[]);
  assert.deepEqual(box.children[0].content,[]);
  assert.equal(insertAtPosition(editor,{...position,id:'deleted'},[{}]),false);
  editor.isEditable = false;
  assert.equal(insertAtPosition(editor,position,[{}]),false);
  editor.isEditable = true;
  editor.getBlock = () => undefined;
  assert.equal(insertAtPosition(editor,position,[{}]),false);
});

test('ordinary text and mixed files fall through to normal paste', () => {
  const png = {type:'image/png'};
  assert.deepEqual(clipboardImages({files:[png]}),[png]);
  assert.deepEqual(clipboardImages({files:[png,{type:'text/plain'}]}),[]);
  assert.deepEqual(clipboardImages({files:[],getData:()=>'<p>메모</p>'}),[]);
});

test('page copies preserve image width and use new IDs for the outline and nested images', () => {
  const box=callout();
  const props = {url:'moment-media://local/'+'a'.repeat(64)+'.png',name:'예시.png',previewWidth:180};
  box.children = [{ id:'photo',type:'image',props,children:[] }];
  const page = makePage({blocks:[{id:'toc',type:'workspaceToc',props:{},children:[]},box]});
  assert.equal(isNotionPages([page]),true);
  const [copy]=copyPageTree([page],page.id);
  const [toc,cloned]=toEditorBlocks(copy.blocks);
  assert.notEqual(toc.id,'toc');
  assert.notEqual(cloned.children[0].id,'photo');
  assert.deepEqual(cloned.children[0].props,props);
});
