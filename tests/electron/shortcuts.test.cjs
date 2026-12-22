const test=require('node:test');
const assert=require('node:assert/strict');
const {launch,inspect}=require('../../src/electron/shortcuts.cjs');
const path=require('node:path');

test('shortcut launch checks type, existence and protocol before invoking the desktop shell',async()=>{
  const calls=[];
  const shell={openExternal:url=>calls.push(url),openPath:file=>{calls.push(file);return '';},showItemInFolder:file=>calls.push(file)};
  assert.equal(await launch(shell,'url','javascript:alert(1)'),false);
  assert.equal(await launch(shell,'file',__filename),false);
  assert.equal(await launch(shell,'folder',__filename),false);
  assert.equal(await launch(shell,'file',path.join(__dirname,'missing.pdf')),false);
  assert.deepEqual(calls,[]);
  assert.equal(await launch(shell,'url','https://example.org'),true);
  assert.deepEqual(calls,['https://example.org/']);
  if (process.platform==='win32') {
    const doc=path.resolve(__dirname,'../../README.md');
    assert.deepEqual(await inspect(doc),{type:'file',target:doc});
    assert.equal(await launch(shell,'folder',__dirname),true);
    assert.equal(await launch(shell,'file',doc,true),true);
    assert.equal(await launch(shell,'file',doc),true);
    assert.deepEqual(calls.slice(1),[__dirname,doc,doc]);
  }
});
