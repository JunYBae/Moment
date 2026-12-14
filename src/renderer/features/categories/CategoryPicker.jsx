import CategoryMark from './CategoryMark.jsx';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';

export default function CategoryPicker({ categories, value, onChange }) {
  const [open, setOpen] = useState(false);
  const pickerRef = useRef(null);
  const triggerRef = useRef(null);
  const selected = categories.find((category) => category.id === value) || categories[0];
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
    <button type="button" ref={triggerRef} className="category-picker-trigger" aria-label={`카테고리: ${selected.name}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => open ? setOpen(false) : openList()} onKeyDown={(event) => { if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); openList(); } }}>
      <CategoryMark category={selected} /><span className="category-picker-label">{selected.name}</span><span className={`category-chevron ${open ? 'open' : ''}`} aria-hidden="true" />
    </button>
    {open && <div className="category-menu" role="listbox" aria-label="카테고리 선택" onKeyDown={onListKeyDown}>
      <div className="category-menu-caption" aria-hidden="true">카테고리 선택</div>
      {categories.map((category) => <button type="button" role="option" key={category.id} aria-selected={category.id === value} tabIndex={-1} className={`category-menu-option ${category.id === value ? 'selected' : ''}`} onClick={() => { onChange(category.id); closeList(); }}><CategoryMark category={category} /><span className="category-menu-name">{category.name}</span>{category.id === value && <Icon name="check" size={15} />}</button>)}
    </div>}
  </div>;
}
