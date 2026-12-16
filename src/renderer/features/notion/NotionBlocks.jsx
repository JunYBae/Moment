import { PageIcon } from './PageIcon.jsx';
import { createContext, useContext, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BlockNoteEditor, BlockNoteSchema, defaultBlockSpecs } from '@blocknote/core';
import { FilePanelExtension, SuggestionMenu, filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from '@blocknote/core/extensions';
import { ko } from '@blocknote/core/locales';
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
import { calloutPosition, clipboardImages, insertAtPosition } from './calloutImages.mjs';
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
  if (!workspace) return <span>{block.props.label || '페이지 링크'}</span>;
  const target = workspace.byId.get(block.props.targetId);
  const child = target?.parentId === workspace.pageId;

  return <div className="notion-document-link" contentEditable={false}>
    {target && <button type="button" className="notion-document-link-open" onClick={() => workspace.onOpen(target.id)}>
      <PageIcon page={target} size={18} />
      <span>{pageTitle(target)}</span>
      <small>{child ? '하위 페이지' : '페이지 링크'}</small>
      <Icon name="right" size={15} />
    </button>}
    {!target && (workspace.reading ? (
      <span className="notion-muted">{block.props.label || '연결된 페이지 없음'}</span>
    ) : (
      <label className="notion-document-link-picker">
        <Icon name="note" size={18} />
        <select aria-label="연결할 페이지" value="" onChange={(event) => {
          const next = workspace.byId.get(event.target.value);
          if (next) editor.updateBlock(block.id, { props: { targetId: next.id, label: pageTitle(next) } });
        }}>
          <option value="">{block.props.label || '연결할 페이지 선택'}</option>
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
  { render: PageBlock, toExternalHTML: ({ block }) => <p>{block.props.label || '페이지 링크'}</p> },
);

function ContentsBlock() {
  const workspace = useContext(WorkspaceLinks);
  if (!workspace) return <span>목차</span>;
  return <div className="outline-block" contentEditable={false}>
    <strong><Icon name="outline" size={16}/>목차</strong>
    <Outline headings={workspace.headings} jump={workspace.jump}/>
  </div>;
}

const workspaceToc = createReactBlockSpec(
  { type: 'workspaceToc', propSchema: {}, content: 'none' },
  { render: ContentsBlock, toExternalHTML: () => <p>목차</p> },
);

const workspaceCallout = createReactBlockSpec(
  { type: 'workspaceCallout', propSchema: {}, content: 'inline' },
  {
    render: ({ contentRef }) => <aside className="notion-document-callout"><div ref={contentRef} /></aside>,
    toExternalHTML: ({ contentRef }) => <blockquote ref={contentRef} />,
  },
);

const editorOptions = {
  schema: BlockNoteSchema.create({
    blockSpecs: { ...defaultBlockSpecs, codeBlock, workspacePage: workspacePage(), workspaceCallout: workspaceCallout(), workspaceToc: workspaceToc() },
  }),
  dictionary: {
    ...ko,
    placeholders: { ...ko.placeholders, default: '글을 쓰거나 /를 눌러 블록을 추가하세요.', emptyDocument: '여기서 글을 시작하세요.' },
  },
  domAttributes: { editor: { 'aria-label': '페이지 본문' } },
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

export default function NotionBlocks({ page, byId, onOpen, onAddChild, onChange, reading, mode, documentRef }) {
  const [initialContent] = useState(() => toEditorBlocks(page.blocks));
  const attachments = Array.from(walkBlocks(page.blocks)).filter(b =>
    ['file','audio','image','video'].includes(b.type) && Boolean(b.props?.url));
  const saving = useRef(false);
  const [notice,setNotice] = useState('');
  async function download({url,name}) {
    if (saving.current) return;
    saving.current = true;
    setNotice('저장 위치를 선택하세요.');
    try {
      const saved = await window.moment.saveOriginal(url,name || '');
      setNotice(saved ? (name || '첨부 파일')+' 저장 완료' : '저장을 취소했습니다.');
    } catch {
      setNotice('저장 실패 · 원본 파일, 웹 주소 또는 저장 위치를 확인하세요.');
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
    if(!window.moment?.startFile)throw new Error('데스크톱 앱에서 첨부할 수 있습니다.');
    window.momentUploads=(window.momentUploads||0)+1;
    window.dispatchEvent(new Event('moment-upload'));
    let id;
    try {
      if(!file.size)throw new Error('빈 파일입니다.');
      id=await window.moment.startFile(file.type);
      const chunk=2*1024*1024;
      for(let i=0;i<file.size;i+=chunk){
        if(!mounted.current)throw new Error('페이지 이동으로 첨부가 취소되었습니다.');
        setNotice(file.name+' · '+Math.floor(i*100/file.size)+'% 저장 중');
        const bytes=new Uint8Array(await file.slice(i,i+chunk).arrayBuffer());
        await window.moment.appendFile(id,bytes);
      }
      const url=await window.moment.finishFile(id,file.size);
      setNotice(file.name+' · 첨부 완료');
      return url;
    }catch(error){
      if(id)await window.moment.finishFile(id,0).catch(()=>{});
      setNotice('첨부 실패 · '+error.message);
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

  async function addImages(position, items) {
    try {
      const images = [];
      for (const item of items) {
        if (!mounted.current) return;
        if (item instanceof File) {
          if (!item.type.startsWith('image/')) throw new Error('이미지 파일을 선택하세요.');
          images.push({ url: await uploadFile(item), name: item.name, previewWidth: 360 });
        } else images.push(item);
      }
      if (mounted.current && !insertAtPosition(editor, position, images)) setNotice('이미지를 추가할 강조 상자가 없습니다.');
    } catch (error) {
      if (mounted.current) setNotice('이미지 추가 실패 · ' + error.message);
    }
  }

  function insertImages(event) {
    if (reading || !event.target.closest('.bn-editor')) return;
    const drop = event.type === 'drop';
    if (drop && (!event.dataTransfer.files.length || event.dataTransfer.types.includes('blocknote/html'))) return;
    const position = calloutPosition(editor, drop ? { left: event.clientX, top: event.clientY } : null);
    if (!position) return;
    const images = clipboardImages(drop ? event.dataTransfer : event.clipboardData);
    if (!images.length) return;
    event.preventDefault();
    event.stopPropagation();
    addImages(position, images);
  }

  function handleEditorEnter(event) {
    if (reading || event.key !== 'Enter' || event.nativeEvent.isComposing || event.shiftKey ||
        event.ctrlKey || event.altKey || event.metaKey || !event.target.closest('.bn-editor') ||
        editor.getExtension(SuggestionMenu)?.shown() || !editor.prosemirrorState.selection.empty) return;
    // Pasting the entire command may bypass the slash menu.
    const command = databaseCommandText();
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

  useImperativeHandle(documentRef, () => ({
    focus: () => editor.focus(),
    markdown: () => editor.blocksToMarkdownLossy(blocksForMarkdown(editor.document, byId)),
  }), [editor, byId]);

  const databaseCommand = /^\.?\/(데이터베이스|database|db)$/i;
  function databaseCommandText() {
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
      const text = child.database && databaseCommandText();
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

  function slashItems(query) {
    const pageItems = [
      { title: '하위 페이지 만들기', aliases: ['page', 'child', '하위', '페이지', '새 페이지'], group: '페이지',
        subtext: '현재 페이지 아래에 만들고 본문에 삽입', icon: <Icon name="plus" />, onItemClick: () => addChildAtCursor() },
      { title: '데이터베이스', aliases: ['database', 'db', '데이터베이스'], group: '페이지',
        subtext: '하위 데이터베이스를 만들고 본문에 연결', icon: <Icon name="table" />,
        onItemClick: () => addChildAtCursor('database') },
      { title: '기존 페이지 연결', aliases: ['link', '링크', '연결'], group: '페이지',
        icon: <Icon name="note" />, onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, pageLinkBlock()) },
      { title: '강조 상자', aliases: ['callout', '콜아웃', '강조'], group: '문서',
        icon: <Icon name="note" />, onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'workspaceCallout' }) },
      { title: '목차', aliases: ['toc', 'table of contents', '목차'], group: '문서',
        subtext: '제목 1~3을 자동으로 정리합니다', icon: <Icon name="outline" />,
        onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'workspaceToc' }) },
    ];
    const defaults = getDefaultReactSlashMenuItems(editor).map(item => {
      if (item.title !== ko.slash_menu.image.title) return item;
      return { ...item, onItemClick: () => {
        const position = calloutPosition(editor);
        if (!position) return item.onItemClick();
        const imageId = insertAtPosition(editor, position, [{}]);
        if (imageId) editor.getExtension(FilePanelExtension)?.showMenu(imageId);
      }};
    });
    return filterSuggestionItems([...pageItems, ...defaults], query);
  }

  return (
    <WorkspaceLinks.Provider value={{ byId, pageId: page.id, onOpen, reading, download, headings, jump }}>
      {headings.length > 0 && <OutlineMenu headings={headings} jump={jump}/>}
      {notice && <div role="status" className="moment-toast download-status">{notice}</div>}
      {attachments.length>0&&<details className="original-files">
        <summary>첨부 파일 {attachments.length}개 · 원본 저장</summary>
        {attachments.map(({id,props})=><button key={id} type="button" onClick={()=>download(props)}>↓ {props.name||'첨부 파일'}</button>)}
      </details>}
      {languageBlock && <CodeLanguageDialog block={languageBlock} editor={editor} close={()=>setLanguageBlock(null)} />}
      <div ref={editorRoot} onPasteCapture={insertImages} onDropCapture={insertImages} onKeyDownCapture={handleEditorEnter} className={reading ? 'code-read-only' : undefined} onMouseDownCapture={e=>{
        if (e.target.closest('.code-language-trigger')) { e.preventDefault(); e.stopPropagation(); }
      }} onClickCapture={e=>{
        const trigger = e.target.closest('.code-language-trigger');
        if (!trigger || reading) return;
        e.stopPropagation();
        setLanguageBlock(editor.getBlock(trigger.dataset.codeId));
      }}>
      <BlockNoteView onErrorCapture={e=>{
        if(['IMG','VIDEO'].includes(e.target.tagName))setNotice('미리보기 실패 · 파일 형식과 외부 주소를 확인하세요.');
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
