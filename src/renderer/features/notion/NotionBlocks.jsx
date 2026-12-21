import { t, getLanguage } from '../../shared/i18n.mjs';
import { PageIcon } from './PageIcon.jsx';
import { createContext, useContext, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BlockNoteEditor, BlockNoteSchema, defaultBlockSpecs } from '@blocknote/core';
import { SuggestionMenu, filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from '@blocknote/core/extensions';
import { ko, en, ja } from '@blocknote/core/locales';
import { codeBlock, CodeLanguageDialog } from './CodeLanguage.jsx';
import { syntaxHighlighter } from '@blocknote/code-block';
import { BlockNoteView } from '@blocknote/mantine';
import {
  FormattingToolbar, FormattingToolbarController, FileDownloadButton, getFormattingToolbarItems,
  useBlockNoteEditor, useComponentsContext, useEditorState, useDictionary,
  createReactBlockSpec, getDefaultReactSlashMenuItems, SuggestionMenuController, useCreateBlockNote } from '@blocknote/react';
import '@blocknote/mantine/style.css';
import Icon from '../../components/Icon.jsx';
import { Outline, OutlineMenu } from './Outline.jsx';
import { calloutPosition, clipboardImages, copyCalloutBlocks, insertAtPosition, insertBlocksAtPosition, moveIntoCallout } from './calloutImages.mjs';
import { documentHeadings, walkBlocks, linkedPageId, pageLinkBlock, safeWebUrl, toEditorBlocks } from './notionContent.mjs';
import { splitMarkdownDocument } from './notionMarkdown.mjs';
import { makeDatabasePage, makePage, pageTitle } from './notionPages.mjs';

const WorkspaceLinks = createContext(null);

function DownloadButton() {
  const { download } = useContext(WorkspaceLinks);
  const editor = useBlockNoteEditor();
  const Components = useComponentsContext();
  const dict = useDictionary();
  const block = useEditorState({
    editor,
    selector: ({editor}) => {
      const blocks = editor.getSelection()?.blocks ?? [editor.getTextCursorPosition().block];
      if (blocks.length === 1 && blocks[0].props.url) return blocks[0];
      return null;
    },
  });
  if (!block) return null;
  const labels = dict.formatting_toolbar.file_download.tooltip;
  const label = labels[block.type] || labels.file;
  return <Components.FormattingToolbar.Button className="bn-button moment-download" label={label}
    mainTooltip={label} onClick={()=>download(block.props)}
    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>
    </svg>}/>;
}

function DocumentToolbar(props) {
  return <FormattingToolbar {...props}>
    {getFormattingToolbarItems(props.blockTypeSelectItems).map(item =>
      item.type === FileDownloadButton ? <DownloadButton key={item.key}/> : item)}
  </FormattingToolbar>;
}

function PageBlock({ block, editor }) {
  const workspace = useContext(WorkspaceLinks);
  if (!workspace) return <span>{block.props.label || t("페이지 링크")}</span>;
  const target = workspace.byId.get(block.props.targetId);
  const child = target?.parentId === workspace.pageId;

  return <div className="notion-document-link" contentEditable={false}>
    {target && <button type="button" className="notion-document-link-open" onClick={() => workspace.onOpen(target.id)}>
      <PageIcon page={target} size={18} />
      <span>{pageTitle(target)}</span>
      <small>{child ? t("하위 페이지") : t("페이지 링크")}</small>
      <Icon name="right" size={15} />
    </button>}
    {!target && (workspace.reading ? (
      <span className="notion-muted">{block.props.label || t("연결된 페이지 없음")}</span>
    ) : (
      <label className="notion-document-link-picker">
        <Icon name="note" size={18} />
        <select aria-label={t("연결할 페이지")} value="" onChange={(event) => {
          const next = workspace.byId.get(event.target.value);
          if (next) editor.updateBlock(block.id, { props: { targetId: next.id, label: pageTitle(next) } });
        }}>
          <option value="">{block.props.label || t("연결할 페이지 선택")}</option>
          {[...workspace.byId.values()].filter((page) => page.id !== workspace.pageId).map((page) => (
            <option key={page.id} value={page.id}>{pageTitle(page)}</option>
          ))}
        </select>
      </label>
    ))}
  </div>;
}

const workspacePage = createReactBlockSpec(
  { type: 'workspacePage', propSchema: { targetId: { default: '' }, label: { default: '' } }, content: 'none' },
  { render: PageBlock, toExternalHTML: ({ block }) => <p>{block.props.label || t("페이지 링크")}</p> },
);

function ContentsBlock() {
  const workspace = useContext(WorkspaceLinks);
  if (!workspace) return <span>{t("목차")}</span>;
  return <div className="outline-block" contentEditable={false}>
    <strong><Icon name="outline" size={16}/>{t("목차")}</strong>
    <Outline headings={workspace.headings} jump={workspace.jump}/>
  </div>;
}

const workspaceToc = createReactBlockSpec(
  { type: 'workspaceToc', propSchema: {}, content: 'none' },
  { render: ContentsBlock, toExternalHTML: () => <p>{t("목차")}</p> },
);

const workspaceCallout = createReactBlockSpec(
  { type: 'workspaceCallout', propSchema: {}, content: 'inline' },
  {
    render: ({ block, contentRef }) => <aside className="notion-document-callout" data-empty={block.content.length===0}><div ref={contentRef} /></aside>,
    toExternalHTML: ({ contentRef }) => <blockquote ref={contentRef} />,
  },
);

// Keep the control outside contentDOM and out of clipboard/Markdown serialization.
const checklistState = new WeakMap();
function updateAction(button, id, state) {
  const item = state?.items.get(id);
  const connected = state?.linked.has(id);
  if (!item || (!connected && item.done)) {
    if (!button.hidden) button.hidden = true;
    return;
  }
  const title = connected ? t("연결된 일정 열기") : t("TODO로 보내기");
  const label = item.title+' · '+title;
  if (!button.hidden && button.dataset.check===id && button.getAttribute('aria-label')===label) return;
  button.hidden = false;
  button.dataset.check = id;
  button.dataset.linked = String(connected);
  button.title = title;
  button.setAttribute('aria-label',label);
}
const checklistSpec = defaultBlockSpecs.checkListItem;
const checkListItem = {
  ...checklistSpec,
  implementation: {
    ...checklistSpec.implementation,
    render(block,editor) {
      const view = checklistSpec.implementation.render.call(this,block,editor);
      if (this.renderType === 'nodeView') {
        const button = document.createElement('button');
        button.type = 'button';
        button.contentEditable = 'false';
        button.className = 'checklist-action';
        updateAction(button,block.id,checklistState.get(editor));
        const ignore = view.ignoreMutation?.bind(view);
        view.ignoreMutation = mutation => mutation.target===button || (ignore?.(mutation) ?? false);
        view.dom.append(button);
      }
      return view;
    },
  },
};

const editorOptions = {
  schema: BlockNoteSchema.create({
    blockSpecs: { ...defaultBlockSpecs, checkListItem, codeBlock, workspacePage: workspacePage(), workspaceCallout: workspaceCallout(), workspaceToc: workspaceToc() },
  }),
  get dictionary() {
    if (getLanguage()!=='ko') return getLanguage()==='ja' ? ja : en;
    return {
      ...ko,
      placeholders: { ...ko.placeholders, default: '글을 쓰거나 /를 눌러 블록을 추가하세요.', emptyDocument: '여기서 글을 시작하세요.' },
    };
  },
  get domAttributes() { return { editor: { 'aria-label': t('페이지 본문') } }; },
  links: { isValidLink: (url) => Boolean(safeWebUrl(url)) },
};

export function parseRichMarkdown(text, filename) {
  const { title, markdown } = splitMarkdownDocument(text, filename);
  const editor = BlockNoteEditor.create(editorOptions);
  return { title, blocks: editor.tryParseMarkdownToBlocks(markdown) };
}

export function serializeRichMarkdown(page, byId) {
  const editor = BlockNoteEditor.create({ ...editorOptions, initialContent: toEditorBlocks(page.blocks) });
  return editor.blocksToMarkdownLossy(blocksForMarkdown(editor.document, byId));
}

function blocksForMarkdown(blocks, byId) {
  return blocks.map((block) => {
    const target = byId.get(linkedPageId(block));
    return {
      ...block,
      ...(target ? { props: { ...block.props, label: pageTitle(target) } } : {}),
      children: blocksForMarkdown(block.children, byId),
    };
  });
}

export default function NotionBlocks({ checks, linked, checkAction, page, byId, onOpen, onAddChild, onChange, reading, mode, documentRef }) {
  const [initialContent] = useState(() => toEditorBlocks(page.blocks));
  const attachments = Array.from(walkBlocks(page.blocks)).filter(b =>
    ['file','audio','image','video'].includes(b.type) && Boolean(b.props?.url));
  const saving = useRef(false);
  const [notice,setNotice] = useState('');
  async function download({url,name}) {
    if (saving.current) return;
    saving.current = true;
    setNotice(t("저장 위치를 선택하세요."));
    try {
      const saved = await window.moment.saveOriginal(url,name || '');
      setNotice(saved ? (name || t("첨부 파일"))+(" " + t("저장 완료")) : t("저장을 취소했습니다."));
    } catch {
      setNotice(t("저장 실패 · 원본 파일, 웹 주소 또는 저장 위치를 확인하세요."));
    } finally {
      saving.current = false;
    }
  }
  useEffect(()=>{
    if (!notice || saving.current) return;
    const timer = setTimeout(()=>setNotice(''),5000);
    return ()=>clearTimeout(timer);
  },[notice]);
  const mounted=useRef(true);
  useLayoutEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);

  async function uploadFile(file) {
    if(!window.moment?.startFile)throw new Error(t("데스크톱 앱에서 첨부할 수 있습니다."));
    window.momentUploads=(window.momentUploads||0)+1;
    window.dispatchEvent(new Event('moment-upload'));
    let id;
    try {
      if(!file.size)throw new Error(t("빈 파일입니다."));
      id=await window.moment.startFile(file.type);
      const chunk=2*1024*1024;
      for(let i=0;i<file.size;i+=chunk){
        if(!mounted.current)throw new Error(t("페이지 이동으로 첨부가 취소되었습니다."));
        setNotice(file.name+' · '+Math.floor(i*100/file.size)+t("% 저장 중"));
        const bytes=new Uint8Array(await file.slice(i,i+chunk).arrayBuffer());
        await window.moment.appendFile(id,bytes);
      }
      const url=await window.moment.finishFile(id,file.size);
      setNotice(file.name+(" " + t("· 첨부 완료")));
      return url;
    }catch(error){
      if(id)await window.moment.finishFile(id,0).catch(()=>{});
      setNotice((t("첨부 실패 ·") + " ")+error.message);
      throw error;
    }finally{
      window.momentUploads--;
      window.dispatchEvent(new Event('moment-upload'));
    }
  }
  const editor = useCreateBlockNote({ ...editorOptions, extensions: [syntaxHighlighter], initialContent, uploadFile });
  const editorRoot = useRef(null);
  const headings = useMemo(() => documentHeadings(page.blocks), [page.blocks]);
  function jump(id) {
    const target = editorRoot.current?.querySelector('.bn-block[data-id="' + CSS.escape(id) + '"]');
    if (!target) return;
    // Reveal only the collapsed ancestors of the selected heading.
    for (let node = target.parentElement; node && node !== editorRoot.current; node = node.parentElement) {
      if (node.matches('.bn-toggle-frame')) {
        node.querySelector(':scope > .bn-toggle-button[aria-expanded="false"]')?.click();
      }
    }
    if (reading) {
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    } else {
      editor.setTextCursorPosition(id, 'start');
      editor.focus();
    }
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      target.animate([{ backgroundColor: 'var(--notion-selection)' }, { backgroundColor: 'transparent' }], 1100);
    }
  }

  async function addFiles(position, files) {
    try {
      const blocks = [];
      for (const file of files) {
        if (!mounted.current) return;
        const kind = file.type.split('/')[0];
        const type = ['image','audio','video'].includes(kind) ? kind : 'file';
        const props = {url:await uploadFile(file),name:file.name};
        if (type === 'image') props.previewWidth = 360;
        blocks.push({type,props});
      }
      if (mounted.current && !insertBlocksAtPosition(editor,position,blocks)) setNotice(t("파일을 추가할 강조 상자가 없습니다."));
    } catch (error) {
      if (mounted.current) setNotice((t("첨부 실패 ·") + " ") + error.message);
    }
  }

  function insertCalloutContent(event) {
    if (reading || !event.target.closest('.bn-editor')) return;
    const drop = event.type === 'drop';
    const data = drop ? event.dataTransfer : event.clipboardData;
    const position = calloutPosition(editor,drop ? {left:event.clientX,top:event.clientY} : null);
    if (!position) return;
    const consume = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (drop && data.types.includes('blocknote/parent')) {
      const nodes = editor.prosemirrorState.selection.nodes;
      if (!nodes?.length || !nodes.every(n=>n.type.name==='blockContainer')) return;
      consume();
      moveIntoCallout(editor,position,nodes.map(n=>n.attrs.id));
      return;
    }
    if (data.files.length && !data.types.includes('blocknote/html')) {
      consume();
      addFiles(position,Array.from(data.files));
      return;
    }
    const images = clipboardImages(data);
    if (images.length) {
      consume();
      insertAtPosition(editor,position,images);
      return;
    }
    if (position.parentId !== position.id || (!drop && !editor.prosemirrorState.selection.empty)) return;
    const html = data.getData('blocknote/html') || data.getData('text/html');
    const text = data.getData('text/markdown') || data.getData('text/plain');
    if (!html && !text) return;
    let blocks;
    try {
      blocks = html ? editor.tryParseHTMLToBlocks(html) : editor.tryParseMarkdownToBlocks(text);
    } catch { return; }
    // Keep plain lines together instead of joining the first one to the callout title.
    if (!html && /[\r\n]/.test(text) && blocks.length===1 && blocks[0].type==='paragraph') {
      blocks = text.split(/\r\n?|\n/).map(line=>({type:'paragraph',content:line,children:[]}));
    }
    // Ordinary inline text should use the editor's native paste behavior.
    if (!blocks.length || (blocks.length===1 && blocks[0].type==='paragraph' && !blocks[0].children.length)) return;
    consume();
    insertBlocksAtPosition(editor,position,copyCalloutBlocks(blocks));
  }

  function handleEditorEnter(event) {
    if (reading || event.key !== 'Enter' || event.nativeEvent.isComposing || event.shiftKey ||
        event.ctrlKey || event.altKey || event.metaKey || !event.target.closest('.bn-editor') ||
        editor.getExtension(SuggestionMenu)?.shown() || !editor.prosemirrorState.selection.empty) return;
    // Pasting the entire command may bypass the slash menu.
    const command = paragraphCommandText();
    if (databaseCommand.test(command)) {
      event.preventDefault();
      event.stopPropagation();
      addChildAtCursor('database');
      return;
    }
    const position = calloutPosition(editor);
    if (!position || position.id !== position.parentId) return;
    event.preventDefault();
    event.stopPropagation();
    insertAtPosition(editor, position, []);
  }

  const [languageBlock, setLanguageBlock] = useState(null);
  const lastApplied = useRef(page.blocks);
  const synchronizing = useRef(false);

  useLayoutEffect(() => {
    if (lastApplied.current === page.blocks) return;
    synchronizing.current = true;
    try {
      editor.transact((transaction) => {
        transaction.setMeta('addToHistory', false);
        editor.replaceBlocks(editor.document, toEditorBlocks(page.blocks));
      });
      lastApplied.current = page.blocks;
    } finally {
      synchronizing.current = false;
    }
  }, [editor, page.blocks]);

  useLayoutEffect(()=>{
    const state = {items:new Map(checks.map(item=>[item.id,item])),linked};
    checklistState.set(editor,state);
    for (const button of editorRoot.current.querySelectorAll('.checklist-action')) {
      updateAction(button,button.closest('.bn-block[data-id]')?.dataset.id,state);
    }
    return ()=>checklistState.delete(editor);
  },[editor,checks,linked,reading]);

  useImperativeHandle(documentRef, () => ({
    focus: () => editor.focus(),
    markdown: () => editor.blocksToMarkdownLossy(blocksForMarkdown(editor.document, byId)),
  }), [editor, byId]);

  const databaseCommand = /^\.?\/(데이터베이스|データベース|database|db)$/i;
  function paragraphCommandText() {
    const block = editor.getTextCursorPosition().block;
    if (block.type !== 'paragraph' || block.content.length !== 1 || block.content[0].type !== 'text') return '';
    const text = block.content[0].text;
    return editor.prosemirrorState.selection.$from.parentOffset === text.length ? text : '';
  }

  function addChildAtCursor(kind = 'page') {
    const child = kind === 'database' ? makeDatabasePage(page.id) : makePage({ parentId: page.id });
    synchronizing.current = true;
    try {
      // BlockNote removes the slash query before invoking the menu item.
      const link = pageLinkBlock(child.id, pageTitle(child));
      const text = child.database && paragraphCommandText();
      if (text && (text === '.' || databaseCommand.test(text))) {
        editor.updateBlock(editor.getTextCursorPosition().block, { type: link.type, props: link.props });
      } else {
        insertOrUpdateBlockForSlashMenu(editor, link);
      }
      onAddChild(child, editor.document);
    } finally {
      synchronizing.current = false;
    }
  }

  function createCallout() {
    // Let native input rules transform the first paragraph, not the container.
    const id = crypto.randomUUID();
    editor.transact(()=>{
      const current = editor.getTextCursorPosition().block;
      const children = current.content?.length ? [] : current.children;
      insertOrUpdateBlockForSlashMenu(editor,{
        type:'workspaceCallout', children:[{id,type:'paragraph',content:[]}, ...children],
      });
      editor.setTextCursorPosition(id,'start');
    });
  }

  function slashItems(query) {
    const pageItems = [
      { title: t("하위 페이지 만들기"), aliases: ['page', 'child', '하위', '페이지', '새 페이지'], group: t("페이지"),
        subtext: t("현재 페이지 아래에 만들고 본문에 삽입"), icon: <Icon name="plus" />, onItemClick: () => addChildAtCursor() },
      { title: t("데이터베이스"), aliases: ['database', 'db', '데이터베이스'], group: t("페이지"),
        subtext: t("하위 데이터베이스를 만들고 본문에 연결"), icon: <Icon name="table" />,
        onItemClick: () => addChildAtCursor('database') },
      { title: t("기존 페이지 연결"), aliases: ['link', '링크', '연결'], group: t("페이지"),
        icon: <Icon name="note" />, onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, pageLinkBlock()) },
      { title: t("강조 상자"), aliases: ['callout', '콜아웃', '강조'], group: t("문서"),
        icon: <Icon name="note" />, onItemClick: createCallout },
      { title: t("목차"), aliases: ['toc', 'table of contents', '목차'], group: t("문서"),
        subtext: t("제목 1~3을 자동으로 정리합니다"), icon: <Icon name="outline" />,
        onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'workspaceToc' }) },
    ];
    const items = [...pageItems, ...getDefaultReactSlashMenuItems(editor)];
    return filterSuggestionItems(items, query).map(item => {
      if (item.key === 'emoji') return item;
      return { ...item, onItemClick: () => {
        const position = calloutPosition(editor);
        // The menu removes "/query" but leaves the optional dot of "./query".
        if ((position || item.onItemClick === createCallout) && paragraphCommandText() === '.') {
          const id = editor.getTextCursorPosition().block.id;
          editor.updateBlock(id,{content:[]});
          editor.setTextCursorPosition(id,'start');
          if (position) position.offset = 0;
        }
        if (position && (position.id === position.parentId || item.key === 'image')) {
          // Let BlockNote run its usual command on a child, never on the box itself.
          const needsTail = !item.key || ['image','file','audio','video','divider'].includes(item.key);
          const slot = insertBlocksAtPosition(editor,position,[{type:'paragraph',content:[]}],needsTail);
          if (!slot) return;
          editor.setTextCursorPosition(slot,'start');
        }
        item.onItemClick();
      }};
    });
  }

  return (
    <WorkspaceLinks.Provider value={{ byId, pageId: page.id, onOpen, reading, download, headings, jump }}>
      {headings.length > 0 && <OutlineMenu headings={headings} jump={jump}/>}
      {notice && <div role="status" className="moment-toast download-status">{notice}</div>}
      {attachments.length>0&&<details className="original-files">
        <summary>{t("첨부 파일")} {attachments.length}{t("개 · 원본 저장")}</summary>
        {attachments.map(({id,props})=><button key={id} type="button" onClick={()=>download(props)}>↓ {props.name||t("첨부 파일")}</button>)}
      </details>}
      {languageBlock && <CodeLanguageDialog block={languageBlock} editor={editor} close={()=>setLanguageBlock(null)} />}
      <div ref={editorRoot} onPasteCapture={insertCalloutContent} onDropCapture={insertCalloutContent} onKeyDownCapture={handleEditorEnter} className={reading ? 'code-read-only' : undefined} onMouseDownCapture={e=>{
        if (e.target.closest('.code-language-trigger, .checklist-action')) { e.preventDefault(); e.stopPropagation(); }
      }} onClickCapture={e=>{
        const check = e.target.closest('.checklist-action');
        if (check) {
          e.stopPropagation();
          checkAction(check.dataset.check);
          return;
        }
        const trigger = e.target.closest('.code-language-trigger');
        if (!trigger || reading) return;
        e.stopPropagation();
        setLanguageBlock(editor.getBlock(trigger.dataset.codeId));
      }}>
      <BlockNoteView onErrorCapture={e=>{
        if(['IMG','VIDEO'].includes(e.target.tagName))setNotice(t("미리보기 실패 · 파일 형식과 외부 주소를 확인하세요."));
      }} className="notion-rich-editor" editor={editor} editable={!reading} theme={mode} formattingToolbar={false} slashMenu={false}
        onChange={() => {
          if (synchronizing.current) return;
          const blocks = editor.document;
          lastApplied.current = blocks;
          onChange(blocks, 'content');
        }}>
        <FormattingToolbarController formattingToolbar={DocumentToolbar}/>
        {!reading && <SuggestionMenuController triggerCharacter="/" getItems={async (query) => slashItems(query)} />}
      </BlockNoteView>
      </div>
    </WorkspaceLinks.Provider>
  );
}
