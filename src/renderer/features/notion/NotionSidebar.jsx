import { t, getLanguage } from '../../shared/i18n.mjs';
import { PageIconButton } from './PageIcon.jsx';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import usePageOrdering from './usePageOrdering.js';
import Icon from '../../components/Icon.jsx';
import NotionPageMenu from './NotionPageMenu.jsx';
import { pageTitle, searchPages } from './notionPages.mjs';
import { sidebarTree, visibleNodes } from './sidebarTree.mjs';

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

// Keep the 31px row and 3px gap in sync with notion.css.
const ROW_HEIGHT = 34;
const OVERSCAN = 8;

function VirtualList({ items, label, children }) {
  const list = useRef(null);
  const [range, setRange] = useState([0, 40]);
  useLayoutEffect(() => {
    const element = list.current;
    const scroller = element.closest('.notion-page-groups');
    function update() {
      const top = scroller.getBoundingClientRect().top - element.getBoundingClientRect().top;
      const first = Math.max(0, Math.floor(top / ROW_HEIGHT) - OVERSCAN);
      const end = Math.max(0, Math.ceil((top + scroller.clientHeight) / ROW_HEIGHT) + OVERSCAN);
      setRange(old => old[0] === first && old[1] === end ? old : [first, end]);
    }
    update();
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    // Favorites can change the offset of the page tree without resizing it.
    for (const group of scroller.children) observer.observe(group);
    scroller.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', update);
    };
  }, [items]);
  return <ul ref={list} className="notion-tree virtual-tree" aria-label={label}
    style={{ height: (items.at(-1)?.end ?? 0) * ROW_HEIGHT }}>
    {children(range)}
  </ul>;
}

function Links({ pages, label, ...props }) {
  const items = useMemo(() => pages.map((page, index) => ({ page, end:index + 1 })), [pages]);
  return <VirtualList items={items} label={label}>
    {([first, end]) => items.slice(first, end).map(({page, end:index}) =>
      <li key={page.id} style={{top:(index - 1) * ROW_HEIGHT}} aria-posinset={index} aria-setsize={items.length}>
        <PageLink language={getLanguage()} page={page} {...props} />
      </li>)}
  </VirtualList>;
}

function PageTree({ childrenByParent, activeId, collapsed, onCollapse, onOpen, onPageMenu }) {
  const [limits, setLimits] = useState(new Map());
  const [pinned, setPinned] = useState(null);
  const items = useMemo(() => sidebarTree(childrenByParent, collapsed, limits, activeId),
    [childrenByParent, collapsed, limits, activeId]);

  function renderLevel(nodes, base, range) {
    return visibleNodes(nodes, range, pinned).map(({ page, start, end, children, more, index }) => {
      const style = { top:(start - base) * ROW_HEIGHT, height:(end - start) * ROW_HEIGHT - 3 };
      if (more) return <li key="more" style={style}>
        <button type="button" className="notion-page-link" onClick={() =>
          setLimits(old => new Map(old).set(page.id, more))}>{t("항목 더 보기")}</button>
      </li>;
      const expanded = !collapsed.has(page.id);
      return <li key={'page-' + page.id} data-page-id={page.id} style={style}
        aria-posinset={index + 1} aria-setsize={nodes.length}>
        <div className="notion-tree-row" title={t("위·아래로 끌어 순서 변경 · 가운데로 끌어 하위로 이동 · Alt + ↑ / ↓")}
          onGotPointerCapture={() => setPinned(start)}
          // Reparenting can unmount this row before lostpointercapture reaches it.
          onPointerUp={() => setPinned(null)} onLostPointerCapture={() => setPinned(null)}>
          {childrenByParent.has(page.id) && <button type="button" className="notion-expand" aria-expanded={expanded} aria-label={t("{} 하위 페이지", pageTitle(page))}
            onClick={() => onCollapse(page.id)}><Icon name={expanded ? 'down' : 'right'} size={13} /></button>}
          <PageLink language={getLanguage()} sortable page={page} activeId={activeId} onOpen={onOpen} onPageMenu={onPageMenu} />
        </div>
        {children && <ul className="notion-tree virtual-tree" style={{height:(end - start - 1) * ROW_HEIGHT - 3}}>
          {renderLevel(children, start + 1, range)}
        </ul>}
      </li>;
    });
  }

  return <VirtualList items={items}>{range => renderLevel(items, 0, range)}</VirtualList>;
}

export default function NotionSidebar({ visible, pages, childrenByParent, activeId, pageActions, onCreate, onImport }) {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [pageMenu, setPageMenu] = useState(null);
  const searchField = useRef(null);
  const fileField = useRef(null);
  const favorites = useMemo(() => pages.filter(page => page.favorite), [pages]);
  const filtered = useMemo(() => query.trim() ? searchPages(pages, query) : null, [pages, query]);
  const movePage = useCallback((id, targetId, position) => {
    if (!pageActions.reorder(id, targetId, position)) return;
    if (position === 'inside') setCollapsed(previous => {
      if (!previous.has(targetId)) return previous;
      const next = new Set(previous);
      next.delete(targetId);
      return next;
    });
  }, [pageActions.reorder]);
  const orderRoot = usePageOrdering(visible && !filtered, movePage);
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
    <h1 id="notion-title">{t("노트")}</h1>
    <div className="notion-create-row">
      <button type="button" className="notion-create" onClick={() => onCreate('page')}>
        <Icon name="plus" size={16} />{t("새 페이지")}
      </button>
      <details className="notion-popover notion-create-menu">
        <summary aria-label={t("페이지 만들기 옵션")}><Icon name="down" size={16} /></summary>
        <div className="notion-menu-items">
          <button type="button" onClick={(event) => createFromMenu(event, 'database')}><Icon name="table" size={16} />{t("새 데이터베이스")}</button>
          <button type="button" onClick={(event) => createFromMenu(event, 'import')}><Icon name="note" size={16} />{t("Markdown 가져오기")}</button>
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
      <input ref={searchField} type="search" aria-label={t("페이지 검색")} placeholder={t("페이지 검색")} value={query} onChange={(event) => setQuery(event.target.value)} />
    </label>
    <div className="notion-page-groups" key={filtered ? "search" : "tree"}>
      {filtered ? (
        <>
          <h2>{t("검색 결과")}</h2>
          <Links pages={filtered} label={t("페이지 검색 결과")} activeId={activeId} onOpen={onOpen} onPageMenu={setPageMenu} />
          {!filtered.length && <p className="notion-muted">{t("검색 결과가 없어요.")}</p>}
        </>
      ) : (
        <>
          {favorites.length > 0 && <section aria-label={t("즐겨찾기")}>
            <h2>{t("즐겨찾기")}</h2>
            <Links pages={favorites} activeId={activeId} onOpen={onOpen} onPageMenu={setPageMenu} />
          </section>}
          <section ref={orderRoot} aria-label={t("페이지 목록")} className="notion-ordered-pages">
            <h2>{t("페이지")}</h2>
            <PageTree childrenByParent={childrenByParent} activeId={activeId} collapsed={collapsed} onCollapse={toggleCollapse} onOpen={onOpen} onPageMenu={setPageMenu} />
          </section>
        </>
      )}
    </div>
    {visible && menuPage && <NotionPageMenu key={menuPage.id} page={menuPage} x={pageMenu.x} y={pageMenu.y}
      onClose={closePageMenu} actions={pageActions} />}
  </section>;
}
