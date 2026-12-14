const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const {createHash, randomUUID} = require('node:crypto');
const {Readable} = require('node:stream');
const {pipeline} = require('node:stream/promises');

const prefix = 'moment-media://local/';
const filename = /^[a-f0-9]{64}\.[a-z0-9]{2,5}$/;
const mime = {
  jpg:'image/jpeg', png:'image/png', gif:'image/gif', webp:'image/webp', avif:'image/avif',
  bmp:'image/bmp', mp4:'video/mp4', webm:'video/webm', ogv:'video/ogg', mov:'video/quicktime',
  mp3:'audio/mpeg', wav:'audio/wav', oga:'audio/ogg', m4a:'audio/mp4', bin:'application/octet-stream'
};
const magic = Buffer.from('MOMENT02');
const maxManifest = 64*1024*1024;
const bad = () => new Error('백업이 손상되었거나 첨부 파일이 누락되었습니다.');
const digest = data => createHash('sha256').update(data).digest();

function references(backup) {
  const files = new Set();
  const json = backup.data?.['moment.notion.pages.v1'] ?? backup.data?.['dayframe.notion.pages.v1'];
  let pages;
  try {pages=JSON.parse(json||'[]')} catch {
    // Recovery exports must still preserve malformed source strings.
    return [...new Set((String(json).match(/[a-f0-9]{64}\.[a-z0-9]{2,5}/g)||[]).filter(name=>json.includes(prefix+name)))].sort();
  }
  if(!Array.isArray(pages))return [];
  const stack = pages.flatMap(p=>p?.blocks || []);
  while(stack.length) {
    const block=stack.pop();
    const url=block?.props?.url;
    if(typeof url==='string' && url.startsWith(prefix)) {
      const name=url.slice(prefix.length);
      if(!filename.test(name)) throw bad();
      files.add(name);
    }
    if(Array.isArray(block?.children)) for(const child of block.children) stack.push(child);
  }
  return [...files].sort();
}

async function readAt(handle, start, size) {
  const data=Buffer.alloc(size);
  for(let n=0;n<size;) {
    const {bytesRead}=await handle.read(data,n,size-n,start+n);
    if(!bytesRead) throw bad();
    n+=bytesRead;
  }
  return data;
}

async function inspect(file) {
  const handle=await fsp.open(file,'r');
  try {
    const {size}=await handle.stat();
    if(size<8 || !(await readAt(handle,0,8)).equals(magic)) {
      if(size>maxManifest) throw bad();
      const text=(await handle.readFile('utf8')).replace(/^\uFEFF/,'');
      if(references(JSON.parse(text)).length) throw bad();
      return {text,files:[],state:{}};
    }
    const header=await readAt(handle,8,36);
    const length=header.readUInt32LE();
    if(length>maxManifest || size<44+length) throw bad();
    const bytes=await readAt(handle,44,length);
    if(!digest(bytes).equals(header.subarray(4))) throw bad();
    const {backup,files,state}=JSON.parse(bytes.toString());
    const ids=references(backup);
    if(!Array.isArray(files)||files.length!==ids.length) throw bad();
    let offset=44+length;
    for(const [i,item] of files.entries()){
      if(item.name!==ids[i]||!Number.isSafeInteger(item.size)||item.size<=0) throw bad();
      item.start=offset;
      offset+=item.size;
      if(offset>size)throw bad();
    }
    if(offset!==size)throw bad();
    return {text:JSON.stringify(backup),files,state:state||{}};
  } finally {await handle.close()}
}

function library(dir) {
  const jobs=new Map();
  const temp=()=>path.join(dir,randomUUID()+'.part');
  async function start(type) {
    await fsp.mkdir(dir,{recursive:true});
    const ext=Object.keys(mime).find(k=>mime[k]===type)||'bin';
    const id=randomUUID(), file=temp();
    await fsp.writeFile(file,'',{flag:'wx'});
    jobs.set(id,{file,ext,hash:createHash('sha256'),size:0});
    return id;
  }
  async function append(id,chunk) {
    const job=jobs.get(id);
    if(!job || !(chunk instanceof Uint8Array)||chunk.length>4*1024*1024) throw bad();
    await fsp.appendFile(job.file,chunk);
    job.hash.update(chunk);
    job.size+=chunk.length;
  }
  async function finish(id,size) {
    const job=jobs.get(id);
    if(!job)throw bad();
    jobs.delete(id);
    try {
      if(!size||job.size!==size)throw bad();
      const name=job.hash.digest('hex')+'.'+job.ext;
      await fsp.rename(job.file,path.join(dir,name));
      return prefix+name;
    } finally {await fsp.rm(job.file,{force:true})}
  }
  async function serve(request) {
    const name=request.url.slice(prefix.length);
    if(!request.url.startsWith(prefix)||!filename.test(name))return new Response(null,{status:404});
    const file=path.join(dir,name);
    const stat=await fsp.stat(file).catch(()=>null);
    if(!stat?.size)return new Response(null,{status:404});
    const size=stat.size;
    const range=/^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range')||'');
    const start=!range?0:range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
    const end=range?.[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1;
    if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
    const headers={'Content-Type':mime[name.split('.')[1]]||mime.bin,'Content-Length':String(end-start+1),
      'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'};
    if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    const body=request.method==='HEAD'?null:Readable.toWeb(fs.createReadStream(file,{start,end}));
    return new Response(body,{status:range?206:200,headers});
  }
  async function save(file,backup,state={}) {
    const files=[];
    for(const name of references(backup)) {
      const stat=await fsp.stat(path.join(dir,name)).catch(()=>null);
      if(!stat?.size)throw bad();
      files.push({name,size:stat.size});
    }
    const bytes=Buffer.from(JSON.stringify({backup,files,state}));
    if(bytes.length>maxManifest)throw new Error('문서 데이터가 너무 큽니다.');
    const header=Buffer.alloc(44);
    magic.copy(header); header.writeUInt32LE(bytes.length,8); digest(bytes).copy(header,12);
    async function* parts(){
      yield header; yield bytes;
      for(const {name,size} of files){
        const hash=createHash('sha256');
        let length=0;
        for await(const chunk of fs.createReadStream(path.join(dir,name))){
          length+=chunk.length;
          hash.update(chunk);
          yield chunk;
        }
        if(length!==size || hash.digest('hex')!==name.split('.')[0])throw bad();
      }
    }
    const partial=file+'.'+randomUUID()+'.part';
    try {
      await pipeline(parts(),fs.createWriteStream(partial,{flags:'wx'}));
      await fsp.rename(partial,file);
    }finally{await fsp.rm(partial,{force:true})}
    return files.length;
  }
  async function restore(file,files) {
    if(!files.length)return;
    await fsp.mkdir(dir,{recursive:true});
    const staged=[];
    try {
      for(const {name,start,size} of files){
        const hash=createHash('sha256'), part=temp();
        staged.push({name,part});
        const stream=fs.createReadStream(file,{start,end:start+size-1});
        stream.on('data',chunk=>hash.update(chunk));
        await pipeline(stream,fs.createWriteStream(part,{flags:'wx'}));
        if(stream.bytesRead!==size || hash.digest('hex')!==name.split('.')[0])throw bad();
      }
      for(const {name,part} of staged) await fsp.rename(part,path.join(dir,name));
    }finally{for(const {part} of staged)await fsp.rm(part,{force:true})}
  }
  return {start,append,finish,serve,save,restore,inspect};
}
module.exports={library};
