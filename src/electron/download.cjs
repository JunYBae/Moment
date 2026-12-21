const { t } = require('./language.js');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { pipeline } = require('node:stream/promises');

function sourceFor(url) {
  const local = /^moment-media:\/\/local\/([a-f0-9]{64}\.([a-z0-9]{2,5}))$/.exec(url);
  if (local) return { local: local[1], extension: '.' + local[2] };
  const image = /^data:image\/(png|jpeg|gif|webp);base64,([a-z0-9+/=]+)$/i.exec(url);
  if (image) return { bytes: Buffer.from(image[2], 'base64'), extension: '.' + image[1] };
  const remote = URL.parse(url);
  if (!remote || !['https:', 'http:'].includes(remote.protocol) || remote.username || remote.password)
    throw new Error(t("지원하지 않는 첨부 주소입니다."));
  let basename = path.basename(remote.pathname);
  try { basename = decodeURIComponent(basename); } catch { /* Keep malformed escapes as text. */ }
  return { remote: remote.href, basename, extension: path.extname(basename) };
}

function suggestedName(name, source) {
  const base = path.basename((name || source.basename || '').replaceAll('\\','/'))
    .replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim().replace(/[. ]+$/,'') || t("첨부파일");
  const ext = source.extension;
  return !path.extname(base) && ext !== '.bin' && /^\.[a-z0-9]{1,10}$/i.test(ext) ? base + ext : base;
}

async function downloadAttachment(dir, url, name, choose, request = fetch) {
  if (typeof url !== 'string' || typeof name !== 'string') throw new Error(t("잘못된 첨부 정보입니다."));
  const source = sourceFor(url);
  const result = await choose({ title:t("첨부 파일 저장"), defaultPath:suggestedName(name, source) });
  if (result.canceled || !result.filePath) return false;

  const dest = result.filePath;
  const temp = path.join(path.dirname(dest), '.moment-'+randomUUID()+'.part');
  try {
    if (source.local) {
      await fs.promises.copyFile(path.join(dir,source.local),temp,fs.constants.COPYFILE_EXCL);
    } else if (source.bytes) {
      await fs.promises.writeFile(temp,source.bytes,{flag:'wx'});
    } else {
      const response = await request(source.remote, {credentials:'omit',signal:AbortSignal.timeout(300000)});
      if (!response.ok || !response.body) throw new Error('HTTP '+response.status);
      // An interrupted source can reject before Windows releases the output file.
      const output = fs.createWriteStream(temp,{flags:'wx'});
      const closed = new Promise(resolve => output.once('close', resolve));
      try {
        await pipeline(response.body, output);
      } finally {
        output.destroy();
        await closed;
      }
    }
    await fs.promises.rename(temp,dest);
    return true;
  } finally {
    await fs.promises.rm(temp,{force:true});
  }
}
module.exports = {downloadAttachment};
