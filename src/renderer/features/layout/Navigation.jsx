import { t } from '../../shared/i18n.mjs';
import CategoryMark from '../categories/CategoryMark.jsx';
import { useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { moveCategory } from '../categories/order.mjs';

const pages = [
  { id: 'home', label: '홈', icon: 'home' },
  { id: 'calendar', label: '캘린더', icon: 'calendar' },
  { id: 'notion', label: '노트', icon: 'note' },
  { id: 'shortcuts', label: '바로가기', icon: 'bookmark' },
];

export default function Navigation({ widgetEnabled, setWidgetEnabled, setFinder, page, setPage, categories, setCategories, highlightedCategory, setHighlightedCategory, setManagingCategories, onOpenSettings }) {
  const categoryDrag = useRef(null);
  const [dropCategory, setDropCategory] = useState(null);
  function clearCategoryDrag() { categoryDrag.current = null; setDropCategory(null); }
  return (
      <aside className="rail" aria-label={t("왼쪽 메뉴")}>
        <nav className="rail-main" aria-label={t("페이지 이동")}>
          {pages.map(({ id, label, icon }) => (
            <button key={id} type="button" className={`rail-button ${page === id ? 'active' : ''}`} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
              <Icon name={icon} />
              <span>{t(label)}</span>
            </button>
          ))}
          <button className="rail-button" title="Ctrl+Shift+F" onClick={()=>setFinder('search')}><Icon name="search"/>{t("통합 검색")}</button>
          <button className="rail-button" title={window.moment?.development ? 'Ctrl+Alt+Shift+M' : 'Ctrl+Alt+M'} onClick={()=>setFinder('quick')}><Icon name="plus"/>{t("빠른 추가")}</button>
        </nav>
        {page === 'calendar' && <>
          <div className="rail-rule" />
          <button className="category-manage" onClick={() => setManagingCategories(true)} aria-label={t("카테고리 관리")}>
            {t("카테고리")} <Icon name="settings" size={14} />
          </button>
          <div className="rail-categories" role="group" aria-label={t("카테고리")}>
          {categories.map((category) => <button key={category.id} type="button" draggable data-hidden={!!category.hidden} className={`rail-category ${highlightedCategory === category.id ? 'selected' : ''} ${dropCategory === category.id ? 'category-drop-target' : ''}`} title={category.hidden ? t("{} 일정 숨김 · 카테고리 관리에서 다시 표시", category.name) : t("{} 일정 강조 · 끌어서 순서 변경", category.name)}
            aria-label={category.hidden ? t("{} 일정 숨김 · 카테고리 관리에서 다시 표시", category.name) : t("{} 일정 강조", category.name)}
            aria-pressed={highlightedCategory === category.id} onClick={() => !category.hidden && setHighlightedCategory((current) => current === category.id ? null : category.id)} onDragStart={(event) => { categoryDrag.current = category.id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', category.id); }} onDragOver={(event) => { if (categoryDrag.current && categoryDrag.current !== category.id) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropCategory(category.id); } }} onDrop={(event) => { const sourceId = categoryDrag.current; if (!sourceId) return; event.preventDefault(); setCategories((current) => moveCategory(current, sourceId, category.id)); clearCategoryDrag(); }} onDragEnd={clearCategoryDrag}><CategoryMark category={category} /><span className="rail-category-name">{category.name}</span>{category.hidden && <Icon name="eyeOff" size={14} />}</button>)}
          <button type="button" className="rail-add" aria-label={t("카테고리 추가")} title={t("카테고리 추가")} onClick={() => setManagingCategories('add')}><Icon name="plus" /></button>
          </div>
        </>}
        {window.moment?.showWidget && (
          <button type="button" className="rail-button rail-widget" role="switch"
            aria-checked={widgetEnabled} aria-label={t("위젯 표시")}
            title={window.moment.development ? t("위젯 표시/숨기기 · Ctrl+Alt+Shift+W") : t("위젯 표시/숨기기 · Ctrl+Alt+W")}
            onClick={() => widgetEnabled ? setWidgetEnabled(false) : window.moment.showWidget()}>
            <Icon name="widget" size={16} />
            {t("위젯")}
            <span className="rail-widget-track" aria-hidden="true" />
          </button>
        )}
        <button type="button" className="rail-button rail-settings" aria-label={t("설정")} title={t("설정")} onClick={onOpenSettings}><Icon name="settings" /></button>
      </aside>
  );
}
