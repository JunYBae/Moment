import { t, getLanguage } from '../../shared/i18n.mjs';
import { ask } from '../../components/NoticeDialog.jsx';
import { PageIcon, PageIconButton } from './PageIcon.jsx';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import ChecklistTransfer from './ChecklistTransfer.jsx';
import {checklist} from './links.mjs';
import Icon from '../../components/Icon.jsx';
import NotionDatabase, { PropertyField } from './NotionDatabase.jsx';
import { blockText, pageLinks, walkBlocks } from './notionContent.mjs';
import { linksTo, removeDatabaseProperty, makePage, pageAncestors, pageTitle, subtreeIds } from './notionPages.mjs';
import { downloadMarkdown } from './notionMarkdown.mjs';

const NotionBlocks = lazy(() => import('./NotionBlocks.jsx'));

export default function NotionPage({ connections, page, byId, childrenByParent, onOpen, onAddPage, onAddEntry, onUpdate, onValue,
  onCopy, onFavorite, onDelete, renameRequested, onRenameHandled, workspace, visible, mode }) {
  const [reading, setReading] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const [opened, setOpened] = useState(visible);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const editorRef = useRef(null);
  const titleRef = useRef(null);
  const linkedEvents = useMemo(()=>connections.events.filter(e=>e.pageId===page.id),[connections.events,page.id]);
  const linked = useMemo(()=>new Map(linkedEvents.filter(e=>e.blockId).map(e=>[e.blockId,e])),[linkedEvents]);
  const checks = useMemo(()=>visible ? checklist(page).filter(item=>item.title.trim()) : [],[visible,page.blocks]);
  function checkAction(id) {
    const event = linked.get(id);
    if (event) connections.open(event);
    else connections.send(page,[id]);
  }
  const parents = pageAncestors(byId, page);
  const parent = parents.at(-1);
  const children = childrenByParent.get(page.id) ?? [];
  const backlinks = Array.from(byId.values()).filter((item) => {
    if (item.id === page.id) return false;
    if (linksTo(item, page.id)) return true;
    if (!Object.values(item.values).includes(page.id)) return false;
    const schema = byId.get(item.parentId)?.database?.properties;
    return schema?.some((property) => property.type === 'relation' && item.values[property.id] === page.id);
  });
  const descendants = optionsOpen ? subtreeIds(childrenByParent, page.id) : null;
  const linkTargets = pageLinks(page.blocks);
  const unconnected = !page.title && !linkTargets.size && !Array.from(walkBlocks(page.blocks)).some(blockText);
  const unlinkedChildren = children.filter((child) => !linkTargets.has(child.id));

  useEffect(() => {
    if (visible) setOpened(true);
  }, [visible]);

  useLayoutEffect(() => {
    if (!renameRequested) return;
    if (reading) {
      setReading(false);
      return;
    }
    titleRef.current?.focus();
    titleRef.current?.select();
    onRenameHandled();
  }, [renameRequested, reading, onRenameHandled]);

  function inMenu(event, action) {
    event.currentTarget.closest('details').open = false;
    setOptionsOpen(false);
    action();
  }

  function createChild() {
    onAddPage(makePage({ parentId: page.id }));
  }

  async function exportDocument() {
    if ((page.database || Array.from(walkBlocks(page.blocks)).some(b=>b.props?.url?.startsWith?.('moment-media:'))) &&
      !await ask({
        title: t("본문만 내보낼까요?"), icon: 'note', accept: t("본문 내보내기"),
        detail: t("Markdown에는 첨부 원본과 데이터베이스가 포함되지 않아요. 함께 보관하려면 설정에서 전체 백업을 사용하세요."),
      })) return;
    try {
      const markdown = editorRef.current?.markdown()
        ?? (await import('./NotionBlocks.jsx')).serializeRichMarkdown(page, byId);
      downloadMarkdown(pageTitle(page), markdown);
      setExportFailed(false);
    } catch {
      setExportFailed(true);
    }
  }

  return <section className={`notion-editor ${page.database ? 'notion-editor-database' : ''}`} aria-label={reading ? t("페이지 읽기") : t("페이지 편집")}>
    <div className="notion-document-toolbar">
      <nav className="notion-breadcrumb" aria-label={t("페이지 경로")}>
        {parents.map((item) => <button type="button" key={item.id} onClick={() => onOpen(item.id)}>{pageTitle(item)}</button>)}
        <span aria-current="page">{pageTitle(page)}</span>
      </nav>
      <div className="notion-document-actions">
        <button type="button" aria-pressed={page.favorite} aria-label={t("즐겨찾기")} title={t("즐겨찾기")}
          onClick={onFavorite}><Icon name="star" size={17} /></button>
        {!reading && <button type="button" onClick={createChild}><Icon name="plus" size={14} />{t("하위 페이지")}</button>}
        <button type="button" aria-pressed={reading} onClick={() => setReading(!reading)}>{reading ? t("편집") : t("미리보기")}</button>
        <details className="notion-popover notion-document-menu" onToggle={(event) => setOptionsOpen(event.currentTarget.open)}>
          <summary aria-label={t("페이지 옵션")}>···</summary>
          {optionsOpen && <div className="notion-menu-items">
            <button type="button" onClick={(event) => inMenu(event, onCopy)}>{t("페이지 복제")}</button>
            <button type="button" onClick={(event) => inMenu(event, connections.backup)}>{t("전체 백업 및 복원")}</button>
            <button type="button" onClick={(event) => inMenu(event, exportDocument)}>{t("Markdown 내보내기 (현재 본문)")}</button>
            <label className="notion-move-label">{t("페이지 이동")}
              <select value={page.parentId ?? ''} onChange={(event) => inMenu(event, () => onUpdate({ parentId: event.target.value || null }))}>
                <option value="">{t("최상위")}</option>
                {[...byId.values()].filter((item) => !descendants.has(item.id)).map((item) => <option key={item.id} value={item.id}>{pageTitle(item)}</option>)}
              </select>
            </label>
            <button type="button" className="notion-menu-delete" onClick={(event) => inMenu(event, onDelete)}>{t("삭제")}</button>
          </div>}
        </details>
      </div>
    </div>
    <div className="notion-save-status">
      <div className="notion-history" aria-label={t("편집 기록")} role="group">
        <button type="button" disabled={!workspace.canUndo} onClick={workspace.undo}>{t("되돌리기")}</button>
        <button type="button" disabled={!workspace.canRedo} onClick={workspace.redo}>{t("다시 실행")}</button>
      </div>
      <span role="status">{workspace.saveFailed ? t("저장하지 못했어요.") : exportFailed ? t("문서를 내보내지 못했어요.") : t("자동 저장됨")}</span>
      {workspace.saveFailed && <button type="button" onClick={workspace.retry}>{t("다시 저장")}</button>}
    </div>
    <div className="note-title-row">
      {reading ? <PageIcon page={page} size={26} /> : <PageIconButton page={page} size={26} />}
      {reading ? <h1 className="notion-read-title">{pageTitle(page)}</h1> : <input
        ref={titleRef} className="notion-title-input" aria-label={t("페이지 제목")} placeholder={t("제목 없음")} autoFocus={visible && unconnected}
        value={page.title} onChange={(event) => onUpdate({ title: event.target.value }, 'title')}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) {
            event.preventDefault();
            editorRef.current?.focus();
          }
        }} />}
    </div>
    {parent?.database && parent.database.properties.length > 0 && (
      <div className="notion-entry-properties" aria-label={t("항목 속성")}>
        {parent.database.properties.map((property) => <label key={property.id}>
          <span>{property.name || t("이름 없는 속성")}</span>
          <PropertyField property={property} value={page.values[property.id]} byId={byId} rowId={page.id} onChange={(value) => onValue(page.id, property.id, value)} />
          {property.type === 'relation' && byId.has(page.values[property.id]) && (
            <button type="button" className="notion-inline-link" onClick={() => onOpen(page.values[property.id])}>{t("열기")}</button>
          )}
        </label>)}
      </div>
    )}
    {page.database && (
      <NotionDatabase database={page.database} entries={children} byId={byId} onOpen={onOpen} onCreate={onAddEntry} onValue={onValue}
        onDeleteProperty={id => workspace.commit(previous => removeDatabaseProperty(previous, page.id, id))}
        onConfig={(changes, group) => onUpdate({ database: { ...page.database, ...changes } }, group)} />
    )}
    {(visible || opened) && <Suspense fallback={<p className="notion-muted" role="status">{t("본문을 여는 중이에요.")}</p>}>
      <NotionBlocks key={getLanguage()} checks={checks} linked={linked} checkAction={checkAction} page={page} byId={byId} onOpen={onOpen} onAddChild={onAddPage} reading={reading} mode={mode} documentRef={editorRef}
        onChange={(blocks, group) => onUpdate({ blocks }, group)} />
    </Suspense>}
    {visible && <section className="moment-links">
      <div>
        <strong>{t("연결 일정")}</strong>
        <button type="button" className="moment-chip" onClick={()=>connections.create(page)}>{t("＋ 일정 연결")}</button>
        <ChecklistTransfer items={checks.filter(item=>!linked.has(item.id))} send={ids=>connections.send(page,ids)} />
      </div>
      {linkedEvents.filter(e=>!e.blockId).map(e=><button key={e.id} className="moment-chip" onClick={()=>connections.open(e)}>{e.done?'✓ ':''}{e.title} · {e.date||'TODO'}</button>)}
      {linked.size>0 && <details className="checklist-links">
        <summary>{t("연결된 체크리스트")} {linked.size}{t("개")}</summary>
        {linkedEvents.filter(e=>e.blockId).map(e=><button type="button" key={e.id} onClick={()=>connections.open(e)}>
          <span>{e.done?'✓ ':''}{e.title}</span><small>{e.date||'TODO'}</small>
        </button>)}
      </details>}
    </section>}
    {!page.database && unlinkedChildren.length > 0 && <PageReferences title={t("하위 페이지")} pages={unlinkedChildren} onOpen={onOpen} />}
    {backlinks.length > 0 && <PageReferences title={t("이 페이지를 참조하는 문서")} pages={backlinks} onOpen={onOpen} />}
  </section>;
}

function PageReferences({ title, pages, onOpen }) {
  return <section className="notion-references" aria-label={title}>
    <h2>{title}</h2>
    {pages.map((page) => <button type="button" className="notion-inline-link" key={page.id} onClick={() => onOpen(page.id)}>
      <PageIcon page={page} size={15} />{pageTitle(page)}
    </button>)}
  </section>;
}
