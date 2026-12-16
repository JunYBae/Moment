import { PageIconButton } from './PageIcon.jsx';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import usePageOrdering from './usePageOrdering.js';
import Icon from '../../components/Icon.jsx';
import NotionPageMenu from './NotionPageMenu.jsx';
import { pageTitle, searchPages } from './notionPages.mjs';

const SIDEBAR_BATCH_SIZE = 50;

const PageLink = memo(function PageLink({ page, activeId, onOpen, onPageMenu, sortable }) {
  function showMenu(event, keyboard = false) {
    event.preventDefault();
    const origin = event.target.closest('button') ?? event.currentTarget.querySelector('.notion-page-link');
    const bounds = origin.getBoundingClientRect();
    onPageMenu({
      id: page.id, origin,
      x: keyboard ? bounds.left : event.clientX,
      y: keyboard ? bounds.bottom : event.clientY,
    });
  }

  return <div className="notion-page-item"
    onContextMenu={event => showMenu(event, event.clientX === 0 && event.clientY === 0)}>
    <PageIconButton page={page} />
    <button type="button" className="notion-page-link" aria-current={activeId === page.id ? 'page' : undefined}
      aria-keyshortcuts={sortable ? 'Shift+F10 Alt+ArrowUp Alt+ArrowDown' : 'Shift+F10'} onClick={() => onOpen(page.id)}
      onKeyDown={(event) => {
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) showMenu(event, true);
      }}>
      <span>{pageTitle(page)}</span>
    </button>
  </div>;
});

function PageTree({ childrenByParent, parentId = null, paged, activeId, collapsed, onCollapse, onOpen, onPageMenu }) {
  const [limit, setLimit] = useState(SIDEBAR_BATCH_SIZE);
  const children = childrenByParent.get(parentId) ?? [];
  if (!children.length) return null;
  const hasMore = paged && limit < children.length;
  const items = hasMore ? children.slice(0, limit) : children;
  if (hasMore && activeId && !items.some((page) => page.id === activeId)) {
    const active = children.find((page) => page.id === activeId);
    if (active) items.push(active);
  }
  return <ul className="notion-tree">
    {items.map((page) => {
      const hasChildren = childrenByParent.has(page.id);
      const expanded = !collapsed.has(page.id);
      return <li key={page.id} data-page-id={page.id}>
        <div className="notion-tree-row" title="길게 눌러 이동 · Alt + ↑ / ↓">
          {hasChildren && <button type="button" className="notion-expand" aria-expanded={expanded} aria-label={`${pageTitle(page)} 하위 페이지`}
            onClick={() => onCollapse(page.id)}><Icon name={expanded ? 'down' : 'right'} size={13} /></button>}
          <PageLink sortable page={page} activeId={activeId} onOpen={onOpen} onPageMenu={onPageMenu} />
        </div>
        {hasChildren && expanded && <PageTree childrenByParent={childrenByParent} parentId={page.id} paged={Boolean(page.database)}
          activeId={activeId} collapsed={collapsed} onCollapse={onCollapse} onOpen={onOpen} onPageMenu={onPageMenu} />}
      </li>;
    })}
    {hasMore && <li><button type="button" className="notion-page-link" onClick={() => setLimit(limit + SIDEBAR_BATCH_SIZE)}>항목 더 보기</button></li>}
  </ul>;
}

export default function NotionSidebar({ visible, pages, childrenByParent, activeId, pageActions, onCreate, onImport }) {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [pageMenu, setPageMenu] = useState(null);
  const searchField = useRef(null);
  const fileField = useRef(null);
  const favorites = pages.filter((page) => page.favorite);
  const filtered = useMemo(() => query.trim() ? searchPages(pages, query) : null, [pages, query]);
  const orderRoot = usePageOrdering(visible && !filtered, pageActions.reorder);
  const menuPage = pageMenu && pages.find((page) => page.id === pageMenu.id);
  const onOpen = pageActions.open;
  const closePageMenu = useCallback((restoreFocus) => {
    setPageMenu(null);
    if (restoreFocus === true && pageMenu?.origin.isConnected) pageMenu.origin.focus({ preventScroll: true });
  }, [pageMenu]);

  useEffect(() => {
    if (!visible) {
      setPageMenu(null);
      return;
    }
    function focusSearch(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchField.current?.focus();
        searchField.current?.select();
      }
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, [visible]);

  function toggleCollapse(id) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function createFromMenu(event, kind) {
    event.currentTarget.closest('details').open = false;
    if (kind === 'import') fileField.current?.click();
    else onCreate(kind);
  }

  return <section className="notion-sidebar" aria-labelledby="notion-title">
    <h1 id="notion-title">노트</h1>
    <div className="notion-create-row">
      <button type="button" className="notion-create" onClick={() => onCreate('page')}>
        <Icon name="plus" size={16} />새 페이지
      </button>
      <details className="notion-popover notion-create-menu">
        <summary aria-label="페이지 만들기 옵션"><Icon name="down" size={16} /></summary>
        <div className="notion-menu-items">
          <button type="button" onClick={(event) => createFromMenu(event, 'database')}><Icon name="table" size={16} />새 데이터베이스</button>
          <button type="button" onClick={(event) => createFromMenu(event, 'import')}><Icon name="note" size={16} />Markdown 가져오기</button>
        </div>
      </details>
      <input ref={fileField} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={(event) => {
        const file = event.target.files[0];
        event.target.value = '';
        if (file) onImport(file);
      }} />
    </div>
    <label className="notion-search">
      <Icon name="search" size={15} />
      <input ref={searchField} type="search" aria-label="페이지 검색" placeholder="페이지 검색" value={query} onChange={(event) => setQuery(event.target.value)} />
    </label>
    <div className="notion-page-groups">
      {filtered ? (
        <>
          <h2>검색 결과</h2>
          <ul className="notion-tree" aria-label="페이지 검색 결과">
            {filtered.map((page) => <li key={page.id}><PageLink page={page} activeId={activeId} onOpen={onOpen} onPageMenu={setPageMenu} /></li>)}
          </ul>
          {!filtered.length && <p className="notion-muted">검색 결과가 없어요.</p>}
        </>
      ) : (
        <>
          {favorites.length > 0 && <section aria-label="즐겨찾기">
            <h2>즐겨찾기</h2>
            <ul className="notion-tree">{favorites.map((page) => <li key={page.id}><PageLink page={page} activeId={activeId} onOpen={onOpen} onPageMenu={setPageMenu} /></li>)}</ul>
          </section>}
          <section ref={orderRoot} aria-label="페이지 목록" className="notion-ordered-pages">
            <h2>페이지</h2>
            <PageTree childrenByParent={childrenByParent} activeId={activeId} collapsed={collapsed} onCollapse={toggleCollapse} onOpen={onOpen} onPageMenu={setPageMenu} />
          </section>
        </>
      )}
    </div>
    {visible && menuPage && <NotionPageMenu key={menuPage.id} page={menuPage} x={pageMenu.x} y={pageMenu.y}
      onClose={closePageMenu} actions={pageActions} />}
  </section>;
}
