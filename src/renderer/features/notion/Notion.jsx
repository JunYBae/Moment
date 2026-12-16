import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { PageIconContext, PageIconPicker } from './PageIcon.jsx';
import NotionPage from './NotionPage.jsx';
import NotionSidebar from './NotionSidebar.jsx';
import { copyPageTree, groupChildren, indexPages, insertChildPage, makeDatabasePage, makePage, pageTitle, reorderPage, subtreeIds, updatePage } from './notionPages.mjs';

export default function Notion({ hidden, mode, workspace, request, connections }) {
  const { pages, commit } = workspace;
  const [selectedId, setSelectedId] = useState(null);
  const [iconId, setIconId] = useState(null);
  const [renameId, setRenameId] = useState(null);
  const [notice, setNotice] = useState('');
  const byId = useMemo(() => indexPages(pages), [pages]);
  const childrenByParent = useMemo(() => groupChildren(pages), [pages]);
  const iconPage = byId.get(iconId);
  const activePage = byId.get(selectedId) ?? childrenByParent.get(null)?.[0];

  const openPage = useCallback((id) => {
    setSelectedId(id);
    setRenameId(null);
    setNotice('');
  }, []);

  useEffect(()=>{if(request) openPage(request.id)},[request,openPage]);
  const finishRename = useCallback(() => setRenameId(null), []);

  function renamePage(id) {
    openPage(id);
    setRenameId(id);
  }

  function addPage(page) {
    commit((previous) => [page, ...previous]);
    openPage(page.id);
  }

  function create(kind) {
    addPage(kind === 'database' ? makeDatabasePage() : makePage());
  }

  async function importFile(file) {
    try {
      const [{ parseRichMarkdown }, text] = await Promise.all([import('./NotionBlocks.jsx'), file.text()]);
      addPage(makePage(parseRichMarkdown(text, file.name)));
    } catch {
      setNotice('파일을 가져오지 못했어요.');
    }
  }

  function addChildPage(child, blocks) {
    commit((previous) => insertChildPage(previous, activePage.id, child, blocks));
    openPage(child.id);
  }

  function editActive(changes, group) {
    commit((previous) => updatePage(previous, activePage.id, changes), group && `${activePage.id}:${group}`);
  }

  const editValue = useCallback((id, propertyId, value) => {
    commit((previous) => {
      const position = previous.findIndex((item) => item.id === id);
      const row = previous[position];
      if (!row || row.values[propertyId] === value) return previous;
      const next = previous.slice();
      next[position] = { ...row, values: { ...row.values, [propertyId]: value }, updatedAt: new Date().toISOString() };
      return next;
    }, `${id}:${propertyId}`);
  }, [commit]);

  function copyPage(id) {
    const copies = copyPageTree(pages, id);
    if (!copies.length) return;
    commit((previous) => [...copies, ...previous]);
    openPage(copies[0].id);
  }

  function favoritePage(id) {
    const page = byId.get(id);
    if (page) commit((previous) => updatePage(previous, id, { favorite: !page.favorite }));
  }

  function confirmPageDeletion(id) {
    const page = byId.get(id);
    if (!page) return;
    const deleted = subtreeIds(childrenByParent, id);
    const title = `“${pageTitle(page)}”`;
    const target = deleted.size > 1 ? `${title} 페이지와 하위 페이지 ${deleted.size - 1}개` : `${title} 페이지`;
    if (!window.confirm(`${target}를 삭제할까요?\n앱을 닫기 전에 되돌리기로 복구할 수 있습니다.`)) return;
    if (!workspace.deletePage(id)) {
      setNotice('페이지를 삭제하지 못했어요. 다시 시도해 주세요.');
      return;
    }
    setNotice('');
    if (deleted.has(activePage?.id)) openPage(page.parentId ?? null);
  }

  const reorder = useCallback((id, targetId, after) => {
    setSelectedId(activePage?.id);
    commit(previous => reorderPage(previous, id, targetId, after));
  }, [activePage?.id, commit]);

  const pageActions = { reorder, open: openPage, rename: renamePage, favorite: favoritePage, copy: copyPage, delete: confirmPageDeletion };

  return <PageIconContext.Provider value={setIconId}>
    <main className="notion-panel" aria-labelledby="notion-title" hidden={hidden}>
      <NotionSidebar visible={!hidden} pages={pages} childrenByParent={childrenByParent} activeId={activePage?.id}
        pageActions={pageActions} onCreate={create} onImport={importFile} />
      <div className="notion-content">
        {notice && <p className="notion-notice" role="status">{notice}</p>}
        {activePage ? (
          <NotionPage connections={connections} key={activePage.id} page={activePage} byId={byId} childrenByParent={childrenByParent}
            workspace={workspace} visible={!hidden} mode={mode} onOpen={openPage} onUpdate={editActive} onValue={editValue}
            renameRequested={renameId === activePage.id} onRenameHandled={finishRename}
            onAddPage={addChildPage}
            onAddEntry={(values) => addPage(makePage({ parentId: activePage.id, values }))}
            onFavorite={() => favoritePage(activePage.id)}
            onCopy={() => copyPage(activePage.id)}
            onDelete={() => confirmPageDeletion(activePage.id)} />
        ) : (
          <div className="notion-empty">{workspace.canUndo&&<button className="moment-chip" onClick={workspace.undo}>삭제 되돌리기</button>}
            <Icon name="note" size={28} />
            <p>새 페이지를 만들어 글을 써 보세요.</p>
          </div>
        )}
        {workspace.saveFailed && !activePage && <div className="notion-notice" role="status">
          저장하지 못했어요. <button type="button" onClick={workspace.retry}>다시 저장</button>
        </div>}
      </div>
      {iconPage && !hidden && <PageIconPicker page={iconPage} onClose={() => setIconId(null)}
        onChoose={emoji => {
          if (emoji !== (iconPage.emoji ?? null)) commit(previous => updatePage(previous, iconPage.id, { emoji }));
          setIconId(null);
        }} />}
    </main>
  </PageIconContext.Provider>;
}
