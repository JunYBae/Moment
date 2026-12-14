import CategoryMark, { shapes } from './CategoryMark.jsx';
import { useEffect, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { moveCategory } from './order.mjs';

export default function CategoryManager({ categories, addNew = false, onClose, onSave }) {
  const [draft, setDraft] = useState(() => {
    const items = categories.map((category) => ({ ...category }));
    if (addNew) items.push({ id: crypto.randomUUID(), name: '', color: '#a988ef' });
    return items;
  });
  const [error, setError] = useState('');
  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') { event.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);
  const update = (id, field, value) => setDraft((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
  function submit(event) {
    event.preventDefault();
    if (draft.some((item) => !item.name.trim())) { setError('카테고리 이름을 입력해 주세요.'); return; }
    if (new Set(draft.map((item) => item.name.trim().toLocaleLowerCase())).size !== draft.length) { setError('카테고리 이름은 서로 달라야 합니다.'); return; }
    onSave(draft.map((item) => ({ ...item, name: item.name.trim() })));
  }
  return <div className="dialog-backdrop category-backdrop" onMouseDown={onClose}><section className="dialog category-dialog" role="dialog" aria-modal="true" aria-labelledby="category-title" onMouseDown={(event) => event.stopPropagation()}>
    <div className="dialog-heading"><div><span className="eyebrow">CATEGORIES</span><h2 id="category-title">카테고리 관리</h2></div><button type="button" className="icon-button" aria-label="닫기" onClick={onClose}><Icon name="close" /></button></div>
    <form onSubmit={submit}>
      <p className="category-description">이름과 색상, 아이콘, 순서를 정해 일정을 구분하세요. 삭제한 카테고리의 일정은 기본으로 이동합니다.</p>
      <div className="category-list">{draft.map((category, index) => <div className="category-entry" key={category.id}>
        <div className="category-row">
        <input className="category-color-input" type="color" value={category.color} aria-label={`${category.name || '카테고리'} 색상`} onChange={(event) => update(category.id, 'color', event.target.value)} />
        <input className="category-name-input" value={category.name} aria-label="카테고리 이름" autoFocus={addNew && category.id === draft[draft.length - 1].id} maxLength={30} onChange={(event) => update(category.id, 'name', event.target.value)} />
        <div className="category-order-controls" aria-label={`${category.name || '카테고리'} 순서`}>
          <button type="button" className="category-order-button" disabled={index === 0} aria-label={`${category.name || '카테고리'} 위로 이동`} title="위로 이동" onClick={() => setDraft((current) => moveCategory(current, category.id, current[index - 1]?.id))}><Icon name="up" size={15} /></button>
          <button type="button" className="category-order-button" disabled={index === draft.length - 1} aria-label={`${category.name || '카테고리'} 아래로 이동`} title="아래로 이동" onClick={() => setDraft((current) => moveCategory(current, category.id, current[index + 1]?.id))}><Icon name="down" size={15} /></button>
        </div>
        <button type="button" className="icon-button category-delete" disabled={category.id === 'violet'} aria-label={`${category.name} 삭제`} title={category.id === 'violet' ? '기본 카테고리는 삭제할 수 없습니다' : '카테고리 삭제'} onClick={() => setDraft((current) => current.filter((item) => item.id !== category.id))}><Icon name="trash" size={16} /></button>
        </div>
        <div className="category-shapes" role="group" aria-label={category.name + ' 아이콘'}>
          {shapes.map(([shape, label]) => <button key={shape} type="button"
            title={label} aria-label={label} aria-pressed={(category.shape ?? 'square') === shape}
            onClick={() => update(category.id, 'shape', shape)}>
            <CategoryMark category={{ color: category.color, shape }} />
          </button>)}
        </div>
      </div>)}</div>
      <button type="button" className="category-add" onClick={() => setDraft((current) => [...current, { id: crypto.randomUUID(), name: '', color: '#a988ef' }])}><Icon name="plus" size={15} /> 카테고리 추가</button>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><span /><button type="button" className="secondary-button" onClick={onClose}>취소</button><button type="submit" className="primary-button">변경 사항 저장</button></div>
    </form>
  </section></div>;
}
