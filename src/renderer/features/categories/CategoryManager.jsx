import { t } from '../../shared/i18n.mjs';
import CategoryMark, { shapes } from './CategoryMark.jsx';
import { useEffect, useState } from 'react';
import { newRule, RuleEditor, withRule } from './RuleSettings.jsx';
import Icon from '../../components/Icon.jsx';
import { moveCategory } from './order.mjs';

export default function CategoryManager({ classification, autoEnabled = classification?.enabled, categories, addNew = false, onClose, onSave }) {
  const [draft, setDraft] = useState(() => {
    const items = categories.map((category) => ({ ...category }));
    if (addNew) items.push({ id: crypto.randomUUID(), name: '', color: '#a988ef' });
    return items;
  });
  const [enabled,setEnabled]=useState(autoEnabled);
  const [rules,setRules]=useState(()=>classification?.rules ?? []);
  const linked=new Map();
  rules.forEach((rule,index)=>{
    if (!linked.has(rule.categoryId)) linked.set(rule.categoryId,[]);
    linked.get(rule.categoryId).push({rule,priority:index+1});
  });
  const [editing,edit]=useState(null);
  const target=draft.find(c=>c.id===editing?.categoryId);
  const [error, setError] = useState('');
  useEffect(() => {
    const onKeyDown = (event) => { if (!editing && event.key === 'Escape') { event.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose,editing]);
  const update = (id, field, value) => setDraft((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
  function submit(event) {
    event.preventDefault();
    if (draft.some((item) => !item.name.trim())) { setError(t("카테고리 이름을 입력해 주세요.")); return; }
    if (new Set(draft.map((item) => item.name.trim().toLocaleLowerCase())).size !== draft.length) { setError(t("카테고리 이름은 서로 달라야 합니다.")); return; }
    onSave(draft.map((item) => ({ ...item, name: item.name.trim() })),rules,enabled===autoEnabled ? undefined : enabled);
  }
  return <div className="dialog-backdrop category-backdrop" onMouseDown={onClose}><section className="dialog category-dialog" role="dialog" aria-modal="true" aria-labelledby="category-title" onMouseDown={(event) => event.stopPropagation()}>
    <div className="dialog-heading"><div><span className="eyebrow">CATEGORIES</span><h2 id="category-title">{t("카테고리 관리")}</h2></div><button type="button" className="icon-button" aria-label={t("닫기")} onClick={onClose}><Icon name="close" /></button></div>
    <form onSubmit={submit}>
      <p className="category-description">{t("이름과 색상, 아이콘, 순서를 정해 일정을 구분하세요. 카테고리를 삭제하면 연결된 규칙도 삭제되고 일정은 기본 카테고리로 이동합니다.")}</p>
      <p className="category-description">{t("숨긴 카테고리는 왼쪽 목록에 회색으로 표시됩니다. 캘린더·오늘·TODO·위젯에서 해당 일정만 숨기고 알림은 유지합니다.")}</p>
      {typeof enabled==='boolean' && <div className="rule-line category-auto">
        <div><strong>{t('자동 분류')}</strong>
          <p className="category-description">{t('모든 카테고리에 적용되며 설정의 자동 분류와 연동됩니다.')}</p></div>
        <button type="button" className="all-day-toggle" role="switch" aria-label={t('자동 분류')}
          aria-checked={enabled} onClick={()=>setEnabled(value=>!value)}><span/></button>
      </div>}
      <div className="category-list">{draft.map((category, index) => <div className="category-entry" key={category.id}>
        <div className="category-row">
        <input className="category-color-input" type="color" value={category.color} aria-label={t("{} 색상", category.name || t('카테고리'))} onChange={(event) => update(category.id, 'color', event.target.value)} />
        <input className="category-name-input" value={category.name} aria-label={t("카테고리 이름")} autoFocus={addNew && category.id === draft[draft.length - 1].id} maxLength={30} onChange={(event) => update(category.id, 'name', event.target.value)} />
        <div className="category-order-controls" aria-label={t("{} 순서", category.name || t('카테고리'))}>
          <button type="button" className="category-order-button" disabled={index === 0} aria-label={t("{} 위로 이동", category.name || t('카테고리'))} title={t("위로 이동")} onClick={() => setDraft((current) => moveCategory(current, category.id, current[index - 1]?.id))}><Icon name="up" size={15} /></button>
          <button type="button" className="category-order-button" disabled={index === draft.length - 1} aria-label={t("{} 아래로 이동", category.name || t('카테고리'))} title={t("아래로 이동")} onClick={() => setDraft((current) => moveCategory(current, category.id, current[index + 1]?.id))}><Icon name="down" size={15} /></button>
        </div>
        <button type="button" className="icon-button category-visibility" data-hidden={!!category.hidden}
          aria-label={t(category.hidden ? "{} 다시 표시" : "{} 숨기기", category.name || t('카테고리'))}
          title={category.hidden ? t("카테고리 다시 표시") : t("카테고리 숨기기")}
          onClick={() => update(category.id, 'hidden', !category.hidden)}>
          <Icon name={category.hidden ? 'eyeOff' : 'eye'} size={17} />
        </button>
        <button type="button" className="icon-button category-delete" disabled={category.id === 'violet'} aria-label={t("{} 삭제", category.name)} title={category.id === 'violet' ? t("기본 카테고리는 삭제할 수 없습니다") : t("카테고리 삭제")} onClick={() => setDraft((current) => current.filter((item) => item.id !== category.id))}><Icon name="trash" size={16} /></button>
        </div>
        <div className="category-shapes" role="group" aria-label={category.name + (" " + t("아이콘"))}>
          {shapes.map(([shape, label]) => <button key={shape} type="button"
            title={t(label)} aria-label={t(label)} aria-pressed={(category.shape ?? 'square') === shape}
            onClick={() => update(category.id, 'shape', shape)}>
            <CategoryMark category={{ color: category.color, shape }} />
          </button>)}
        </div>
        {classification && <div className="category-rules">
          <div className="category-rule-heading">
            <span>{t('분류 규칙')} · {linked.get(category.id)?.length ?? 0}</span>
            <button type="button" className="rule-action rule-add" disabled={!category.name.trim()}
              aria-label={category.name+' '+t('+ 규칙 추가')} onClick={()=>edit(newRule(category.id))}>{t('+ 규칙 추가')}</button>
          </div>
          {linked.get(category.id)?.map(({rule,priority})=><button key={rule.id} type="button"
            className="category-rule-item" title={t('규칙 수정')} onClick={()=>edit(rule)}>
            <span className="category-rule-number">{priority}</span>
            <span><strong>{rule.name}</strong>
              <small>{[rule.targets.includes('local') && t('일정'),rule.targets.includes('todo') && t('TODO')].filter(Boolean).join(' · ')} · {rule.field==='title'?t('제목'):t('메모')} · {rule.keywords.join(', ')}</small>
            </span>
            {!rule.enabled && <small>{t('사용 안 함')}</small>}
            <span aria-hidden="true">›</span>
          </button>)}
        </div>}
      </div>)}</div>
      {classification && rules!==classification.rules && <p className="category-description">{t('변경 사항을 저장하면 규칙도 함께 저장됩니다.')}</p>}
      <button type="button" className="category-add" onClick={() => setDraft((current) => [...current, { id: crypto.randomUUID(), name: '', color: '#a988ef' }])}><Icon name="plus" size={15} /> {t("카테고리 추가")}</button>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><span /><button type="button" className="secondary-button" onClick={onClose}>{t("취소")}</button><button type="submit" className="primary-button">{t("변경 사항 저장")}</button></div>
    </form>
  </section>
    {editing && target && <RuleEditor rule={editing} categories={[target]} locked close={()=>edit(null)}
      remove={rules.some(rule=>rule.id===editing.id) ? id=>{
        setRules(current=>current.filter(rule=>rule.id!==id));
        return true;
      } : undefined}
      save={item=>{ setRules(current=>withRule(current,item)); return true; }}/>}
  </div>;
}
