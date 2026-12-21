import { t } from '../../shared/i18n.mjs';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';

export function Outline({ headings, jump }) {
  if (!headings.length) return <p className="outline-empty">{t("제목 1~3을 추가하면 여기에 표시됩니다.")}</p>;
  return <nav className="document-outline" aria-label={t("문서 목차")}>
    {headings.map(({id, level, title}) => (
      <button type="button" key={id} data-level={level} onMouseDown={e => e.preventDefault()} onClick={() => jump(id)}>
        {title}
      </button>
    ))}
  </nav>;
}

export function OutlineMenu({ headings, jump }) {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  const button = useRef(null);
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!menu.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return <div className="outline-menu" ref={menu} onKeyDown={e => {
    if (e.key === 'Escape') { setOpen(false); button.current.focus(); }
  }} onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  }}>
    <button type="button" className="outline-toggle" aria-expanded={open} ref={button} onClick={() => setOpen(!open)}>
      <Icon name="outline" size={15}/>{t("목차")} <span>{headings.length}</span><Icon name={open ? 'up' : 'down'} size={14}/>
    </button>
    {open && <Outline headings={headings} jump={id => { setOpen(false); jump(id); }}/>}
  </div>;
}
