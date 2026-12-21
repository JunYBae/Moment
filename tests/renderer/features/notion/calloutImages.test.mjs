import test from 'node:test';
import assert from 'node:assert/strict';
import { copyCalloutBlocks, insertBlocksAtPosition, moveIntoCallout } from '../../../../src/renderer/features/notion/calloutImages.mjs';

const text = text => ({type:'text',text,styles:{bold:true}});
function fixture() {
  const box = {id:'box',type:'workspaceCallout',content:[text('앞뒤')],children:[]};
  const position = {parentId:'box',id:'box',offset:1};
  const editor = {
    isEditable:true, getBlock:id=>id==='box'?box:undefined, transact:fn=>fn(),
    updateBlock(id,patch) { assert.equal(id,'box'); Object.assign(box,patch); },
    setTextCursorPosition(id) { this.cursor=id; },
  };
  return {editor,box,position};
}

test('mixed file and checklist insertion preserves the surrounding text and order',()=>{
  const {editor,box,position} = fixture();
  const blocks = ['file','video','audio','checkListItem'].map(type=>({type,props:{}}));
  insertBlocksAtPosition(editor,position,blocks);
  assert.deepEqual(box.content,[text('앞')]);
  assert.deepEqual(box.children.map(b=>b.type),['file','video','audio','checkListItem','paragraph']);
  assert.deepEqual(box.children.at(-1).content,[text('뒤')]);
  assert.equal(new Set(box.children.map(b=>b.id)).size,5);
});

test('copy refreshes nested IDs and a move cannot remove its own target or ancestor',()=>{
  const {editor,box,position} = fixture();
  const root = {id:'parent',type:'paragraph',children:[box]};
  const [copy] = copyCalloutBlocks([root]);
  assert.notEqual(copy.id,root.id);
  assert.notEqual(copy.children[0].id,box.id);
  assert.deepEqual(copy.children[0].content,box.content);
  editor.getBlock=id=>({box,parent:root})[id];
  editor.removeBlocks=()=>assert.fail('invalid move removed blocks');
  for (const id of ['box','parent','missing']) assert.equal(moveIntoCallout(editor,position,[id]),false);
  editor.isEditable=false;
  assert.equal(insertBlocksAtPosition(editor,position,[root]),false);
});
