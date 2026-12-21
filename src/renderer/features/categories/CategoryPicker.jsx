import { t } from '../../shared/i18n.mjs';
import CategoryMark from './CategoryMark.jsx';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';

function AutoMark() {
  return <svg className="category-mark category-auto-mark" aria-hidden="true" viewBox="0 0 24 24"
    fill="currentColor" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">
    <path d="M10 5Q11.5 12 18 13.5Q11.5 15 10 22Q8.5 15 2 13.5Q8.5 12 10 5Z"/>
    <path d="M18.5 2v6M15.5 5h6M19.5 17v4M17.5 19h4" fill="none"/>
  </svg>;
}

export default function CategoryPicker({ autoEnabled, auto, pendingAuto, categories, value, onChange }) {
  const [open, setOpen] = useState(false);
  const pickerRef = useRef(null);
  const triggerRef = useRef(null);
  const automatic = !!(autoEnabled && auto);
  const selected = categories.find(category => category.id === value) || categories[0];
  const label = automatic && pendingAuto ? t('자동 분류') : selected.name;
  useEffect(() => {
    if (!open) return undefined;
    function outside(event) {
      if (!pickerRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  function openList() {
    setOpen(true);
    requestAnimationFrame(() => pickerRef.current?.querySelector('[aria-selected="true"]')?.focus());
  }
  function closeList() {
    setOpen(false);
    triggerRef.current?.focus();
  }
  function onListKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeList();
      return;
    }
    const options = Array.from(pickerRef.current?.querySelectorAll('[role="option"]') || []);
    const index = options.indexOf(document.activeElement);
    let next = index;
    if (event.key === 'ArrowDown') next = Math.min(options.length - 1, index + 1);
    else if (event.key === 'ArrowUp') next = Math.max(0, index - 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = options.length - 1;
    else return;
    event.preventDefault();
    options[next]?.focus();
  }
  return <div className="category-picker" ref={pickerRef} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button type="button" ref={triggerRef} className="category-picker-trigger" aria-label={t("카테고리: {}", label)} aria-haspopup="listbox" aria-expanded={open} onClick={() => open ? setOpen(false) : openList()} onKeyDown={(event) => { if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); openList(); } }}>
      {automatic ? <AutoMark /> : <CategoryMark category={selected} />}<span className="category-picker-label">{label}</span><span className={`category-chevron ${open ? 'open' : ''}`} aria-hidden="true" />
    </button>
    {open && <div className="category-menu" role="listbox" aria-label={t("카테고리 선택")} onKeyDown={onListKeyDown}>
      <div className="category-menu-caption" aria-hidden="true">{t("카테고리 선택")}</div>
      {autoEnabled && <button type="button" className={`category-menu-option ${automatic ? 'selected' : ''}`} role="option" tabIndex={-1}
        aria-selected={automatic} onClick={()=>{onChange(null);closeList();}}>
        <AutoMark /><span className="category-menu-name">{t('자동 분류')}</span>
        {automatic && <Icon name="check" size={15} />}
      </button>}
      {categories.map((category) => <button type="button" role="option" key={category.id} aria-selected={!automatic && category.id === value} tabIndex={-1} className={`category-menu-option ${!automatic && category.id === value ? 'selected' : ''}`} onClick={() => { onChange(category.id); closeList(); }}><CategoryMark category={category} /><span className="category-menu-name">{category.name}</span>{!automatic && category.id === value && <Icon name="check" size={15} />}</button>)}
    </div>}
  </div>;
}
