import { t } from '../../shared/i18n.mjs';
import { useLayoutEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';

export default function ChecklistTransfer({items,send}) {
  const [open,setOpen] = useState(false);
  if (!items.length) return null;
  const pending = items.filter(item=>!item.done).length;
  return <>
    <button type="button" className="moment-chip checklist-transfer" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <Icon name="check" size={15}/> {t("체크리스트 가져오기")} <b>{items.length}</b>
    </button>
    {open && <TransferDialog items={items} pending={pending} send={send} close={()=>setOpen(false)}/>}
  </>;
}

function TransferDialog({items,pending,send,close}) {
  const dialog = useRef(null);
  const all = useRef(null);
  const [includeDone,setIncludeDone] = useState(false);
  const [selected,setSelected] = useState(new Set());
  const visible = includeDone ? items : items.filter(item=>!item.done);
  const ids = visible.filter(item=>selected.has(item.id)).map(item=>item.id);
  const checked = ids.length>0 && ids.length===visible.length;
  useLayoutEffect(()=>{
    const node = dialog.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  useLayoutEffect(()=>{ all.current.indeterminate = ids.length>0 && !checked; },[ids.length,checked]);
  function toggle(id) {
    setSelected(old=>{
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  return <dialog className="checklist-dialog" ref={dialog} aria-labelledby="transfer-title" onCancel={close}>
    <header><strong id="transfer-title">{t("체크리스트를 TODO로 보내기")}</strong>
      <button type="button" aria-label={t("닫기")} onClick={close}><Icon name="close"/></button>
    </header>
    <div className="transfer-options">
      <label><input ref={all} type="checkbox" checked={checked} disabled={!visible.length}
        onChange={()=>setSelected(new Set(checked ? [] : visible.map(item=>item.id)))}/>{t("전체 선택")}</label>
      {pending<items.length && <label><input type="checkbox" checked={includeDone}
        onChange={e=>{
          setIncludeDone(e.target.checked);
          if (!e.target.checked) setSelected(new Set(items.filter(item=>!item.done && selected.has(item.id)).map(item=>item.id)));
        }}/>{t("완료 항목 포함")}</label>}
    </div>
    <div className="transfer-items">
      {visible.map(item=><label key={item.id}>
        <input type="checkbox" checked={selected.has(item.id)} onChange={()=>toggle(item.id)}/>
        <span>{item.title}</span>{item.done && <small>{t("완료")}</small>}
      </label>)}
      {!visible.length && <p>{t("미완료 항목이 없습니다.")}</p>}
    </div>
    <footer>
      <button type="button" onClick={close}>{t("취소")}</button>
      <button type="button" className="primary-button" disabled={!ids.length}
        onClick={()=>{send(ids);close();}}>{t("{}개 TODO로 보내기",ids.length)}</button>
    </footer>
  </dialog>;
}
