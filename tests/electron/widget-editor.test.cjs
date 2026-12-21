const test = require('node:test');
const assert = require('node:assert/strict');
const {editorBounds} = require('../../src/electron/widget-editor.cjs');

test('editor opens beside the widget on the current monitor and fits a short work area',()=>{
  const area = {x:-1600,y:80,width:1600,height:900};
  const widget = {x:-1600,y:100,width:350,height:540};
  assert.deepEqual(editorBounds(widget,area,567),{x:-1242,y:80,width:535,height:567});
  assert.deepEqual(editorBounds({...widget,x:-350,y:440},area,567),{x:-893,y:413,width:535,height:567});
  const small = {x:0,y:0,width:500,height:450};
  assert.deepEqual(editorBounds(small,small,810),small);
});

test('widget notices fit either edge and small secondary monitors',()=>{
  const area = {x:-1200,y:40,width:1200,height:700};
  assert.deepEqual(editorBounds({x:-350,y:520,width:350,height:260},area,284,442),{x:-800,y:456,width:442,height:284});
  const tiny = {x:450,y:0,width:400,height:200};
  assert.deepEqual(editorBounds(tiny,tiny,284,442),tiny);
});

test('widget menu disables Outlook deletion and rejects requests from another window',async()=>{
  const {EventEmitter} = require('node:events');
  const ipcMain = new EventEmitter();
  ipcMain.handle = ()=>{};
  let menu;
  const owner = {isVisible:()=>true};
  const main = {};
  require('../../src/electron/widget-editor.cjs').registerWidgetEditor({
    ipcMain, main:()=>main, widget:()=>owner, isWindowFrame:(sender,win)=>sender===win,
    Menu:{buildFromTemplate:items=>({popup:({window})=>{assert.equal(window,owner);menu=items;}})},
  });
  const data = {event:{id:'outlook-1',outlook:true}};
  ipcMain.emit('editor:open',owner,data);
  assert.equal(menu,undefined);
  ipcMain.emit('editor:open',main,data);
  assert.equal(menu[0].label,'수정');
  assert.equal(menu[1].enabled,false);
  await menu[1].click();
});
