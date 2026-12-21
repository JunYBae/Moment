const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {library}=require('../../src/electron/library.cjs');

test('backup transfers nested originals over 10 MiB, deduplicates and rejects corruption',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'moment-media-test-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const source=library(path.join(root,'first')),target=library(path.join(root,'second'));
  const id=await source.start('video/mp4');
  const chunk=Buffer.alloc(1024*1024,42);
  for(let i=0;i<12;i++) await source.append(id,chunk);
  const url=await source.finish(id,chunk.length*12);
  const block={type:'video',props:{url,name:'영상.mp4'},children:[]};
  const backup={data:{'moment.notion.pages.v1':JSON.stringify([{blocks:[{children:[block]},block]}])}};
  const file=path.join(root,'example.moment');
  assert.equal(await source.save(file,backup,{seen:{a:123}}),1);
  const {files,text,state}=await target.inspect(file);
  assert.deepEqual(JSON.parse(text),backup);
  assert.deepEqual(state.seen,{a:123});
  await target.restore(file,files);
  const part=await target.serve(new Request(url,{headers:{Range:'bytes=1024-2047'}}));
  assert.equal(part.status,206);
  assert.deepEqual(Buffer.from(await part.arrayBuffer()),chunk.subarray(0,1024));
  const handle=await fs.open(file,'r+');
  await handle.write(Buffer.from([0]),0,1,files[0].start);
  await handle.close();
  await assert.rejects(target.restore(file,files),/손상/);
  await fs.truncate(file,99);
  await assert.rejects(target.inspect(file),/손상/);
  await assert.rejects(library(path.join(root,'empty')).save(file,backup),/누락/);
});

test('rejects standalone JSON even when renamed to .moment',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'moment-legacy-test-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const file=path.join(root,'old.json'), backup={format:'moment-backup',version:1,data:{}};
  await fs.writeFile(file,JSON.stringify(backup));
  const media=library(root);
  await assert.rejects(media.inspect(file),/\.moment/);
  const renamed=path.join(root,'renamed.moment');
  await fs.rename(file,renamed);
  await assert.rejects(media.inspect(renamed),/\.moment/);
});

test('a .moment archive without attachments still loads',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'moment-archive-test-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const media=library(root);
  const file=path.join(root,'empty.moment'), backup={format:'moment-backup',version:1,data:{}};
  assert.equal(await media.save(file,backup),0);
  assert.deepEqual(await media.inspect(file),{text:JSON.stringify(backup),files:[],state:{}});
});
