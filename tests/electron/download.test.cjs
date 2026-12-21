const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {downloadAttachment} = require('../../src/electron/download.cjs');

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),'moment-save-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const filePath = path.join(dir,'저장.txt');
  const choose = async () => ({filePath});
  return {dir,filePath,choose};
}
test('local attachment keeps original bytes and a safe Korean filename',async t=>{
  const {dir,filePath}=await fixture(t);
  const file='f'.repeat(64)+'.bin';
  const bytes=Buffer.from([0,1,128,255]);
  await fs.writeFile(path.join(dir,file),bytes);
  assert.equal(await downloadAttachment(dir,'moment-media://local/'+file,'../자료.txt',async options=>{
    assert.equal(options.defaultPath,'자료.txt');
    return {filePath};
  }),true);
  assert.deepEqual(await fs.readFile(filePath),bytes);
});
test('legacy embedded images have an extension',async t=>{
  const {dir,filePath}=await fixture(t);
  await downloadAttachment(dir,'data:image/png;base64,AQID','그림',async options=>{
    assert.equal(options.defaultPath,'그림.png');
    return {filePath};
  });
  assert.deepEqual(await fs.readFile(filePath),Buffer.from([1,2,3]));
});
test('cancel skips the request and invalid paths never open a dialog',async()=>{
  const url='https://example.org/test';
  assert.equal(await downloadAttachment('',url,'',async()=>({canceled:true}),assert.fail),false);
  for(const bad of ['file:///x','moment-media://local/../test','javascript:void(0)'])
    await assert.rejects(downloadAttachment('',bad,'',assert.fail),/지원하지/);
});
test('remote stream replaces destination only after success',async t=>{
  const {dir,filePath,choose}=await fixture(t);
  const save=request=>downloadAttachment(dir,'https://example.org/report.txt','',choose,request);
  await save(async()=>new Response('original'));
  await assert.rejects(save(async()=>new Response(null,{status:404})),/404/);
  await assert.rejects(save(async()=>({ok:true,body:(async function*(){
    yield Buffer.from('partial');
    throw new Error('interrupted');
  })()})),/interrupted/);
  assert.equal(await fs.readFile(filePath,'utf8'),'original');
  assert.deepEqual(await fs.readdir(dir),['저장.txt']);
});

test('interrupted download waits for pending output to close before cleanup',async t=>{
  const {dir,choose}=await fixture(t);
  const nativeFs = require('node:fs');
  const { Writable } = require('node:stream');
  let closed = false;
  t.mock.method(nativeFs,'createWriteStream',file=>new Writable({
    write(chunk, encoding, callback) { callback(); },
    destroy(error, callback) {
      // Model an open that finishes only after the source has failed.
      fs.writeFile(file,'partial').then(()=>{ closed=true; callback(error); },callback);
    },
  }));
  const request=async()=>({ok:true,body:(async function*(){
    yield Buffer.from('partial');
    throw new Error('interrupted');
  })()});
  await assert.rejects(downloadAttachment(dir,'https://example.org/file','',choose,request),/interrupted/);
  assert.equal(closed,true);
  assert.deepEqual(await fs.readdir(dir),[]);
});
