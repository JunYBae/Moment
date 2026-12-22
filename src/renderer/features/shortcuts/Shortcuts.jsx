import {useEffect,useMemo,useRef,useState} from 'react';
import Icon from '../../components/Icon.jsx';
import {ask,notify} from '../../components/NoticeDialog.jsx';
import {t} from '../../shared/i18n.mjs';
import {read,storage} from '../../shared/storage.js';
import {STORAGE_KEYS} from '../../shared/storageKeys.mjs';
import {icons,colors,validColor,initialGroups,moveItem,orderedFavorites,applyFavoriteOrder,moveRelative,removeGroup,validGroups,validTarget} from './shortcuts.mjs';
import {convertIcon,maxIconBytes} from './customIcon.mjs';
import '../../styles/shortcuts.css';

const kinds={folder:'폴더',url:'웹 주소',file:'파일'};
const symbols={folder:'folder',url:'globe',file:'note'};
const title=g=>g.name || t('기본 그룹');
const basename=path=>path.split('\\').filter(Boolean).pop() || path;
const invalid=()=>t('로컬 폴더, 지원하는 문서·이미지·미디어 파일 또는 HTTP(S) 주소를 입력하세요.');
function newItem(type,target='') {
  return {id:crypto.randomUUID(),name:basename(target),type,target,icon:symbols[type],color:colors[Object.keys(kinds).indexOf(type)],favorite:false};
}

function putShortcut(groups,item,group) {
  return groups.map(g=>{
    if (g.id!==group) return {...g,items:g.items.filter(i=>i.id!==item.id)};
    return {...g,collapsed:false,items:g.items.some(i=>i.id===item.id)
      ? g.items.map(i=>i.id===item.id ? item : i) : g.items.concat(item)};
  });
}

export function useShortcuts() {
  const [groups,setGroups]=useState(()=>read(STORAGE_KEYS.shortcuts,initialGroups()));
  const items=useMemo(()=>groups.flatMap(g=>g.items),[groups]);
  const favorites=useMemo(()=>orderedFavorites(items),[items]);
  function save(next,silent=false,order=favorites) {
    try {
      next=applyFavoriteOrder(next,order);
      if (!validGroups(next)) throw Error();
      storage.setItem(STORAGE_KEYS.shortcuts,JSON.stringify(next));
      setGroups(next);
      return true;
    } catch {
      if (!silent) notify(t('바로가기를 저장하지 못했습니다.'));
      return false;
    }
  }
  async function open(item,reveal=false) {
    try {
      if (await window.moment?.openShortcut(item.type,item.target,reveal)) return true;
    } catch { /* The file may have moved. */ }
    await notify(t('바로가기를 열 수 없습니다. 편집에서 경로를 확인하세요.'));
    return false;
  }
  function favoriteDraft(id) {
    if (id===undefined) return {edit:false,group:'default',item:{...newItem('folder'),favorite:true}};
    for (const group of groups) {
      const item=group.items.find(i=>i.id===id && i.favorite);
      if (item) return {edit:true,group:group.id,item};
    }
  }
  function saveFavorite(original,item,group,remove) {
    if (!remove && (item?.id!==original.item.id || !groups.some(g=>g.id===group))) return false;
    if (!original.edit) {
      if (remove || items.some(i=>i.id===item.id)) return false;
      return save(putShortcut(groups,item,group),true);
    }
    const source=groups.find(g=>g.id===original.group);
    const current=source?.items.find(i=>i.id===original.item.id);
    if (!current?.favorite || JSON.stringify(current)!==JSON.stringify(original.item)) return false;
    if (remove) return save(groups.map(g=>g===source ? {...g,items:g.items.filter(i=>i!==current)} : g),true);
    return save(putShortcut(groups,item,group),true);
  }
  function reorderFavorite(id,targetId,after) {
    const order=moveRelative(favorites,id,targetId,after);
    if (order!==favorites) save(groups,false,order);
  }
  return {groups,items,favorites,save,open,favoriteDraft,saveFavorite,reorderFavorite};
}

export function ShortcutEditor({draft,groups,close,submit,bridge=window.moment}) {
  const ref=useRef(null);
  const [item,setItem]=useState(()=>draft.isGroup || icons.includes(draft.item.icon) ? draft.item : {...draft.item,icon:symbols[draft.item.type]});
  const [group,setGroup]=useState(draft.group);
  const [choosing,setChoosing]=useState(false);
  const iconInput=useRef(null);
  const [converting,setConverting]=useState(false);
  async function attachIcon(event) {
    const file=event.target.files[0];
    event.target.value='';
    if (!file) return;
    if (file.size>maxIconBytes) return setError(t('5MB 이하의 이미지를 선택하세요.'));
    setConverting(true);
    try {
      const customIcon=await convertIcon(file);
      update({customIcon});
    } catch {
      setError(t('이미지를 읽을 수 없습니다. PNG, JPG 또는 WebP 파일을 선택하세요.'));
    } finally {
      setConverting(false);
    }
  }
  const [error,setError]=useState('');
  const update=patch=>{setError('');setItem(prev=>({...prev,...patch}));};
  useEffect(()=>{
    const el=ref.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  async function browse(type) {
    setChoosing(false);
    try {
      const target=await bridge.pickShortcut(type);
      if (target) update({type,target,name:item.name || basename(target).slice(0,120)});
    } catch { setError(invalid()); }
  }
  async function finish(e) {
    e.preventDefault();
    if (converting) return;
    if (!item.name.trim()) return setError(t('이름을 입력하세요.'));
    const value={...item,name:item.name.trim()};
    if (!draft.isGroup) {
      value.target=item.target.trim();
      if (!validColor(item.color)) return setError(t('색상을 #RRGGBB 형식으로 입력하세요.'));
      if (item.type!=='url') {
        try {
          const found=await bridge?.inspectShortcutPath(value.target);
          value.type=found?.type ?? (/\.[^\\]+$/.test(value.target)?'file':'folder');
        } catch { return setError(invalid()); }
      }
      if (!validTarget(value.type,value.target)) return setError(invalid());
    }
    if (await submit(value,group)===false) setError(t('바로가기를 저장하지 못했습니다.'));
  }
  const heading=draft.isGroup ? (draft.edit?t('그룹 수정'):t('그룹 추가')) : (draft.edit?t('바로가기 수정'):t('바로가기 추가'));
  return <dialog className="shortcut-editor" ref={ref} onCancel={close} aria-label={heading}>
    <form onSubmit={finish}>
      <header><h2>{heading}</h2><button type="button" aria-label={t('닫기')} onClick={close}><Icon name="close"/></button></header>
      {!draft.isGroup && <div className="shortcut-kinds">{['folder','url'].map(type=>
        <button type="button" key={type} aria-pressed={(item.type==='url')===(type==='url')} onClick={()=>{
          setChoosing(false);
          if ((item.type==='url')!==(type==='url')) update({type,target:'',icon:item.icon===symbols[item.type]?symbols[type]:item.icon});
        }}><Icon name={symbols[type]}/>{type==='url'?'URL':t('폴더 및 파일')}</button>)}</div>}
      <label>{t('이름')}<input autoFocus required maxLength={120} value={item.name} onChange={e=>update({name:e.target.value})}/></label>
      {!draft.isGroup && <>
        <label>{item.type==='url'?'URL':t('경로')}<span className="shortcut-path">
          <input required placeholder={item.type==='url'?'https://':'C:\\…'} value={item.target} onChange={e=>update({target:e.target.value})}/>
          {item.type!=='url' && <span className="shortcut-browse" onBlur={e=>{if (!e.currentTarget.contains(e.relatedTarget)) setChoosing(false);}}>
            <button type="button" aria-expanded={choosing} onClick={()=>setChoosing(!choosing)}>{t('찾아보기')}<Icon name="down" size={14}/></button>
            {choosing && <span>{['folder','file'].map(type=><button key={type} type="button" onClick={()=>browse(type)}><Icon name={symbols[type]}/>{t(kinds[type])}</button>)}</span>}
          </span>}
        </span></label>
        <label>{t('그룹')}<select value={group} onChange={e=>setGroup(e.target.value)}>
          {groups.map(g=><option key={g.id} value={g.id}>{title(g)}</option>)}
        </select></label>
        <div className="shortcut-custom">
          <div className="shortcut-options">{icons.map(icon=><button type="button" key={icon} aria-label={t('아이콘 {}',icons.indexOf(icon)+1)}
          disabled={converting} aria-pressed={!item.customIcon && icon===item.icon} style={{color:item.color}} onClick={()=>update({icon,customIcon:undefined})}><Icon name={icon}/></button>)}
            <button type="button" className="shortcut-attach" disabled={converting} aria-pressed={!!item.customIcon}
              title={t('아이콘 이미지 첨부')+' · PNG, JPG, WebP · 5MB'} aria-label={t('아이콘 이미지 첨부')} onClick={()=>iconInput.current.click()}>
              {item.customIcon ? <img alt="" src={'data:image/png;base64,'+item.customIcon}/> : <Icon name="plus"/>}
            </button>
            <input ref={iconInput} type="file" hidden accept=".png,.jpg,.jpeg,.webp" onChange={attachIcon}/>
          </div>
        <div className="shortcut-options">{colors.map(color=><button type="button" key={color} aria-label={t('색상 {}',colors.indexOf(color)+1)}
          aria-pressed={color===item.color} onClick={()=>update({color})}><i style={{background:color}}/></button>)}
          <input type="color" aria-label={t('사용자 지정 색상')} value={validColor(item.color)?item.color:'#888888'} onChange={e=>update({color:e.target.value})}/>
          </div>
          <div className="shortcut-custom-row"><span>{t('색상 코드')}</span>
            <input aria-label={t('색상 코드')} maxLength={7} placeholder="#RRGGBB" value={item.color} onChange={e=>update({color:e.target.value})}/>
          </div>
        </div>
        <button className="shortcut-fav" type="button" aria-pressed={item.favorite} onClick={()=>update({favorite:!item.favorite})}><Icon name="star"/>{t('즐겨찾기')}</button>
      </>}
      {error && <small role="alert">{error}</small>}
      <footer><button type="button" onClick={close}>{t('취소')}</button><button className="shortcut-primary" disabled={converting} type="submit">{t('저장')}</button></footer>
    </form>
  </dialog>;
}

export default function Shortcuts({model:{groups,items,favorites,save,open,reorderFavorite}}) {
  const [draft,setDraft]=useState(null);
  const [menu,setMenu]=useState(null);
  const [query,setQuery]=useState('');
  const searchInput=useRef(null);
  const drag=useRef(null);
  const filter=query.trim().toLowerCase();
  const [insert,setInsert]=useState(null);
  useEffect(()=>{
    if (!menu) return;
    const dismiss=e=>{if (!e.target.closest?.('.shortcut-menu')) setMenu(null);};
    const escape=e=>{if(e.key==='Escape')setMenu(null);};
    window.addEventListener('pointerdown',dismiss);
    window.addEventListener('keydown',escape);
    return ()=>{window.removeEventListener('pointerdown',dismiss);window.removeEventListener('keydown',escape);};
  },[menu]);
  function add(group) { setDraft({group,item:newItem('folder')}); }
  function editGroup(g) {
    setDraft({isGroup:true,edit:!!g,item:g || {id:crypto.randomUUID(),name:'',collapsed:false,items:[]}});
  }
  function submit(item,group) {
    let next;
    if (draft.isGroup) next=draft.edit ? groups.map(g=>g.id===item.id ? item : g) : groups.concat(item);
    else next=putShortcut(groups,item,group);
    if (save(next)) {setDraft(null);setQuery('');}
  }
  function toggle(item) {
    save(groups.map(g=>({...g,items:g.items.map(i=>i===item ? {...i,favorite:!i.favorite} : i)})));
  }
  async function remove(item,isGroup=false) {
    if (!await ask({title:isGroup?t('그룹을 삭제할까요?'):t('바로가기를 삭제할까요?'),subject:title(item),
      detail:isGroup?t('그룹 안의 바로가기는 기본 그룹으로 이동합니다.'):t('원본 파일과 폴더는 그대로 유지됩니다.'),
      cancel:t('취소'),accept:t('삭제'),danger:true})) return;
    save(isGroup ? removeGroup(groups,item.id) : groups.map(g=>({...g,items:g.items.filter(i=>i!==item)})));
  }
  function start(e,value) {
    drag.current=value;
    e.dataTransfer.setData('text/plain',value.id);
    e.dataTransfer.effectAllowed='move';
  }
  function end() {drag.current=null;setInsert(null);}
  function dropZone(group,targetId) {
    const id=targetId ?? group.id;
    const kind=!group ? 'favorite' : targetId ? 'card' : 'group';
    const marker=insert?.kind===kind && insert.id===id ? insert.side : undefined;
    function side(e) {
      const rect=e.currentTarget.getBoundingClientRect();
      const after=kind==='group' ? e.clientY>=rect.top+rect.height/2 : e.clientX>=rect.left+rect.width/2;
      return after ? 'after' : 'before';
    }
    function accepts(source) {
      if (kind==='favorite') return source?.fromFavorites;
      // Let the enclosing section handle a group dragged over one of its cards.
      return !(kind==='card' && source?.group);
    }
    return {
      'data-insert':marker,
      'data-over':kind==='group' && insert?.kind==='append' && insert.id===id,
      onDragOver:e=>{
        const source=drag.current;
        if (!accepts(source)) return;
        e.preventDefault();
        e.stopPropagation();
        if (source?.id===id) return setInsert(null);
        if (source) e.dataTransfer.dropEffect='move';
        if (!source || (kind==='group' && !source.group)) {
          setInsert({kind:'append',id:group.id});
        } else setInsert({kind,id,side:side(e)});
      },
      onDragLeave:e=>{
        if (!e.currentTarget.contains(e.relatedTarget)) setInsert(prev=>prev?.id===id ? null : prev);
      },
      onDrop:async e=>{
        const source=drag.current;
        if (!accepts(source)) return;
        e.preventDefault();
        e.stopPropagation();
        const after=side(e)==='after';
        end();
        if (kind==='favorite') {
          reorderFavorite(source.id,id,after);
        } else if (source?.group) {
          const order=moveRelative(groups,source.id,id,after);
          if (order!==groups) save(order);
        } else if (source) {
          const order=moveItem(groups,source.id,group.id,targetId,after);
          if (order!==groups) save(order);
        } else if (e.dataTransfer.files.length) {
          try {
            const entries=await Promise.all(Array.from(e.dataTransfer.files,file=>window.moment.inspectShortcut(file)));
            if (entries.some(entry=>!entry)) return notify(invalid());
            const added=entries.map(({type,target})=>({...newItem(type,target),name:basename(target).slice(0,120)}));
            save(groups.map(g=>g===group ? {...g,collapsed:false,items:g.items.concat(added)} : g));
          } catch { notify(invalid()); }
        }
      },
    };
  }
  function show(e,item) {
    e.preventDefault();
    const group=groups.find(g=>g.items.includes(item)).id;
    setMenu({item,group,x:Math.max(8,Math.min(e.clientX,innerWidth-214)),y:Math.max(8,Math.min(e.clientY,innerHeight-276))});
  }
  function card(item,g) {
    return <article key={item.id} className="shortcut-card" style={{'--tint':item.color}} draggable
      onDragStart={e=>start(e,{id:item.id,fromFavorites:!g})} onDragEnd={end} onContextMenu={e=>show(e,item)} {...dropZone(g,item.id)}>
      <button className="shortcut-launch" title={item.target} onClick={()=>open(item)}>
        <span>{item.customIcon ? <img alt="" draggable={false} src={'data:image/png;base64,'+item.customIcon}/> : <Icon name={icons.includes(item.icon)?item.icon:symbols[item.type]} size={22}/>}</span>
        <strong>{item.name}</strong><small>{t(kinds[item.type])}</small>
      </button>
      <button className="shortcut-star" aria-label={t('즐겨찾기')} aria-pressed={item.favorite} onClick={()=>toggle(item)}><Icon name="star" size={16}/></button>
      <button className="shortcut-more" aria-label={t('더 보기')} onClick={e=>show(e,item)}>•••</button>
    </article>;
  }
  const target=menu?.item;
  return <main className="shortcuts" onScroll={()=>setMenu(null)} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setInsert(null);}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();end();}}>
    <header><h1><Icon name="bookmark" size={26}/>{t('바로가기')}</h1>
      <button onClick={()=>editGroup()}><Icon name="plus"/>{t('그룹 추가')}</button>
      <button className="shortcut-primary" onClick={()=>add('default')}><Icon name="plus"/>{t('바로가기 추가')}</button>
    </header>
    <div className="shortcut-search" role="search">
      <label><Icon name="search" size={17}/>
        <input ref={searchInput} type="search" aria-label={t('바로가기 검색')} placeholder={t('바로가기 검색')}
          value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      {query && <button type="button" className="shortcut-clear" title={t('검색어 지우기')} aria-label={t('검색어 지우기')}
        onMouseDown={e=>e.preventDefault()} onClick={()=>{setQuery('');searchInput.current.focus();}}>
        <Icon name="close" size={14}/>
      </button>}
    </div>
    {!filter && !!favorites.length && <section><h2><Icon name="star"/>{t('즐겨찾기')}</h2>
      <div className="shortcut-grid shortcut-favorites">{favorites.map(i=>card(i))}</div></section>}
    {groups.map(g=>{
      const visible=g.items.filter(i=>i.name.toLowerCase().includes(filter));
      if (filter && !visible.length) return null;
      return <section key={g.id} {...dropZone(g)}>
        <header draggable onDragStart={e=>start(e,{id:g.id,group:true})} onDragEnd={end}>
          <button className="shortcut-heading" aria-expanded={!g.collapsed || !!filter} disabled={!!filter}
            onClick={()=>save(groups.map(x=>x===g?{...x,collapsed:!x.collapsed}:x))}>
            <Icon name="left" size={16}/><strong>{title(g)}</strong><small>{visible.length}</small>
          </button>
          <button aria-label={t('그룹 수정')} onClick={()=>editGroup(g)}><Icon name="edit" size={16}/></button>
          {g.id!=='default' && <button aria-label={t('그룹 삭제')} onClick={()=>remove(g,true)}><Icon name="trash" size={16}/></button>}
        </header>
        {(!g.collapsed || filter) && <div className="shortcut-grid">
          {visible.map(i=>card(i,g))}
          <button className="shortcut-add" data-insert={insert?.kind==='append' && insert.id===g.id ? 'before' : undefined} aria-label={t('{}에 바로가기 추가',title(g))} title={t('바로가기 추가')} onClick={()=>add(g.id)}><Icon name="plus" size={28}/></button>
        </div>}
      </section>;
    })}
    {filter && !items.some(i=>i.name.toLowerCase().includes(filter)) && <p>{t('검색 결과가 없습니다.')}</p>}
    {draft && <ShortcutEditor draft={draft} groups={groups} close={()=>setDraft(null)} submit={submit}/>}
    {menu && <div className="shortcut-menu" style={{left:menu.x,top:menu.y}} onClick={()=>setMenu(null)}>
      <button onClick={()=>open(target)}>{t('열기')}</button>
      <button onClick={()=>setDraft({item:target,group:menu.group,edit:true})}>{t('수정')}</button>
      <button onClick={()=>toggle(target)}>{target.favorite?t('즐겨찾기 해제'):t('즐겨찾기 추가')}</button>
      <button onClick={()=>navigator.clipboard.writeText(target.target).catch(()=>notify(t('복사하지 못했습니다.')))}>{t('경로 복사')}</button>
      {target.type!=='url' && <button onClick={()=>open(target,true)}>{t('파일 위치 열기')}</button>}
      <button onClick={()=>remove(target)}>{t('삭제')}</button>
    </div>}
  </main>;
}
