import {validCustomIcon} from './shortcuts.mjs';

export const maxIconBytes=5*1024*1024;

// Check the signature before asking the browser to decode any user-selected file.
async function imageType(file) {
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const header=String.fromCharCode(...bytes);
  if (/\.png$/i.test(file.name) && header.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (/\.jpe?g$/i.test(file.name) && header.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (/\.webp$/i.test(file.name) && header.startsWith('RIFF') && header.slice(8)==='WEBP') return 'image/webp';
  throw Error('Unsupported image');
}

export async function convertIcon(file) {
  if (!file.size || file.size>maxIconBytes) throw Error('Invalid image size');
  const type=await imageType(file);
  const url=URL.createObjectURL(file.slice(0,file.size,type));
  try {
    const image=new Image();
    await new Promise((resolve,reject)=>{
      image.onload=resolve;
      image.onerror=reject;
      image.src=url;
    });
    const {naturalWidth:w,naturalHeight:h}=image;
    if (!w || !h || w*h>32000000) throw Error('Invalid dimensions');
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d');
    const scale=128/Math.max(w,h);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,(128-w*scale)/2,(128-h*scale)/2,w*scale,h*scale);
    const png=canvas.toDataURL('image/png').split(',')[1];
    if (!validCustomIcon(png)) throw Error('Invalid PNG');
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
}
