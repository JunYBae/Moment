export const icons=['folder','globe','note','star','calendar','home'];
export const colors=['#aa86e5','#619de5','#49b89b','#e8a052','#e47b96','#8995ad'];
export const initialGroups=()=>[{id:'default',name:'',collapsed:false,items:[]}];

export function validTarget(type,target) {
  if (typeof target!=='string' || !target || target!==target.trim() || /[\x00-\x1f]/.test(target)) return false;
  if (type==='url') {
    try {
      const url=new URL(target);
      return /^https?:\/\//i.test(target) && !url.username && !url.password;
    } catch { return false; }
  }
  // Only absolute local drive paths. Reject device paths, alternate streams and shell aliases.
  if (!/^[a-z]:\\/i.test(target) || /[<>:"|?*/]/.test(target.slice(2))) return false;
  if (target.slice(3).split('\\').some(part=>/[. ]$/.test(part) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part))) return false;
  return type==='folder' || (type==='file' && /\.(pdf|txt|md|csv|rtf|docx?|xlsx?|pptx?|odt|ods|odp|hwp|hwpx|png|jpe?g|gif|webp|bmp|mp[34]|wav|mov|avi|mkv|zip)$/i.test(target));
}

export const validIcon=value=>typeof value==='string' && (icons.includes(value) || /^\p{RGI_Emoji}$/v.test(value));
export const validColor=value=>typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value);

const crcTable=Uint32Array.from({length:256},(_,value)=>{
  for(let n=0;n<8;n++) value=(value>>>1)^((value&1)?0xedb88320:0);
  return value;
});

// Only accept the bounded 128px PNG payload produced by the icon editor.
export function validCustomIcon(value) {
  if (typeof value!=='string' || value.length>100000 || value.length%4 ||
      !value.startsWith('iVBORw0KGgoAAAANSUhEUgAAAIAAAACA') || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return false;
  const bytes=atob(value);
  const u32=i=>((bytes.charCodeAt(i)<<24)|(bytes.charCodeAt(i+1)<<16)|(bytes.charCodeAt(i+2)<<8)|bytes.charCodeAt(i+3))>>>0;
  let pixels=false;
  for(let i=8;i+12<=bytes.length;){
    const size=u32(i), type=bytes.slice(i+4,i+8);
    if (i+12+size>bytes.length || (i>8 && type==='IHDR')) return false;
    let crc=0xffffffff;
    for(let j=i+4;j<i+8+size;j++) crc=crcTable[(crc^bytes.charCodeAt(j))&255]^(crc>>>8);
    if ((~crc>>>0)!==u32(i+8+size)) return false;
    if (type==='IDAT' && size) pixels=true;
    if (type==='IEND') return pixels && !size && i+12===bytes.length && u32(i+8)===0xae426082;
    i+=12+size;
  }
  return false;
}

export function validGroups(groups) {
  const ids=new Set();
  function unique(id) {
    if (typeof id!=='string' || !id || ids.has(id)) return false;
    ids.add(id);
    return true;
  }
  const label=s=>typeof s==='string' && s.trim() && s.length<=120;
  return Array.isArray(groups) && groups.some(g=>g?.id==='default') &&
    groups.every(g=>g && unique(g.id) && (label(g.name) || (g.id==='default' && g.name==='')) &&
      typeof g.collapsed==='boolean' && Array.isArray(g.items) && g.items.every(i=>i && unique(i.id) &&
        label(i.name) && validTarget(i.type,i.target) && validIcon(i.icon) && (i.customIcon===undefined || validCustomIcon(i.customIcon)) && validColor(i.color) &&
        typeof i.favorite==='boolean' && (i.favoritePosition===undefined ||
          (i.favorite && Number.isSafeInteger(i.favoritePosition) && i.favoritePosition>=0))));
}

export function moveItem(groups,id,to,targetId,after=false) {
  const item=groups.flatMap(g=>g.items).find(i=>i.id===id);
  if (!item || !groups.some(g=>g.id===to) || targetId===id) return groups;
  return groups.map(g=>{
    const items=g.items.filter(i=>i.id!==id);
    if (g.id!==to) return {...g,items};
    const index=items.findIndex(i=>i.id===targetId);
    items.splice(index<0 ? items.length : index+Number(after),0,item);
    return {...g,items,collapsed:false};
  });
}

export function removeGroup(groups,id) {
  const removed=groups.find(g=>g.id===id);
  if (!removed || id==='default') return groups;
  return groups.filter(g=>g!==removed).map(g=>g.id==='default'
    ? {...g,collapsed:false,items:g.items.concat(removed.items)} : g);
}

export function orderedFavorites(items) {
  return items.filter(i=>i.favorite).sort((a,b)=>
    (a.favoritePosition ?? Infinity)-(b.favoritePosition ?? Infinity));
}

// Preserve existing favorites across group changes. Newly starred items go last.
export function applyFavoriteOrder(groups,order) {
  const selected=new Set(groups.flatMap(g=>g.items.filter(i=>i.favorite).map(i=>i.id)));
  const positions=new Map();
  for (const {id} of order) if (selected.delete(id)) positions.set(id,positions.size);
  for (const id of selected) positions.set(id,positions.size);
  return groups.map(g=>({...g,items:g.items.map(item=>{
    const position=positions.get(item.id);
    if (item.favoritePosition===position) return item;
    const next={...item};
    if (position===undefined) delete next.favoritePosition;
    else next.favoritePosition=position;
    return next;
  })}));
}

export function moveRelative(list,id,targetId,after) {
  if (id===targetId) return list;
  const source=list.find(i=>i.id===id);
  const result=list.filter(i=>i.id!==id);
  const index=result.findIndex(i=>i.id===targetId);
  if (!source || index<0) return list;
  result.splice(index+(after?1:0),0,source);
  return result.every((i,n)=>i===list[n]) ? list : result;
}
