import { t } from '../../shared/i18n.mjs';
import { safeWebUrl, walkBlocks } from './notionContent.mjs';

export function clipboardImages(data) {
  const files = Array.from(data.files);
  if (files.length) return files.every(file => file.type.startsWith('image/')) ? files : [];
  // BlockNote includes HTML as well as text when copying an image block.
  const html = data.getData('blocknote/html') || data.getData('text/html');
  if (!html || !/<img\b|data-content-type=["']image["']/i.test(html)) return [];
  const template = document.createElement('template');
  template.innerHTML = html;
  const fragment = template.content;
  const images = [...fragment.querySelectorAll('img, [data-content-type="image"]')];
  const result = [];
  for (const image of images) {
    if (!fragment.contains(image)) continue;
    const img = image.querySelector('img') || image;
    const src = image.getAttribute('data-url') || img.getAttribute('src') || '';
    const url = /^moment-media:\/\/local\/[a-f0-9]{64}\.[a-z0-9]{2,5}$/.test(src) ? src : safeWebUrl(src);
    if (!url) return [];
    const width = Number(image.getAttribute('data-preview-width') || img.getAttribute('width'));
    result.push({ url, name: image.getAttribute('data-name') || img.getAttribute('alt') || t("이미지"),
      ...(width >= 64 && width <= 4096 ? { previewWidth: width } : {}) });
    image.remove();
  }
  return fragment.textContent.trim() ? [] : result;
}

// ProseMirror offsets count UTF-16 code units. Preserve link targets and text styles.
export function splitInline(parts, offset) {
  const before = [], after = [];
  let remaining = Math.max(0, offset);
  for (const part of parts) {
    const link = part.type === 'link';
    const length = link ? part.content.reduce((n, item) => n + item.text.length, 0) : part.text.length;
    if (remaining >= length) before.push(part);
    else if (remaining <= 0) after.push(part);
    else if (link) {
      const [left, right] = splitInline(part.content, remaining);
      before.push({ ...part, content: left });
      after.push({ ...part, content: right });
    } else {
      before.push({ ...part, text: part.text.slice(0, remaining) });
      after.push({ ...part, text: part.text.slice(remaining) });
    }
    remaining -= length;
  }
  return [before, after];
}

export function calloutPosition(editor, coords) {
  if (!editor.isEditable) return null;
  const hit = coords && editor.prosemirrorView.posAtCoords(coords);
  if (coords && !hit) return null;
  return editor.transact(tr => {
    const pos = hit ? tr.doc.resolve(hit.pos) : tr.selection.$from;
    for (let depth = pos.depth; depth > 0; depth--) {
      const node = pos.node(depth);
      if (node.type.name !== 'blockContainer') continue;
      const block = editor.getBlock(node.attrs.id);
      if (!block) return null;
      const parent = block.type === 'workspaceCallout' ? block : editor.getParentBlock(block);
      if (parent?.type !== 'workspaceCallout') return null;
      if (block.type === 'codeBlock' || block.type === 'table') return null;
      return { parentId: parent.id, id: block.id, offset: pos.parentOffset };
    }
    return null;
  });
}

export function insertAtPosition(editor, position, images) {
  return insertBlocksAtPosition(editor,position,images.map(props=>({type:'image',props})));
}

export function insertBlocksAtPosition(editor, position, blocks, needsTail = false) {
  if (!editor.isEditable || !position) return false;
  const {parentId, id, offset} = position;
  const box = editor.getBlock(parentId);
  if (box?.type !== 'workspaceCallout') return false;
  const first = id === parentId;
  const index = box.children.findIndex(child => child.id === id);
  const block = first ? box : box.children[index];
  if (!block) return false;
  const children = [...box.children];
  const inserted = blocks.map(block => ({...block,id:block.id ?? crypto.randomUUID()}));
  const patch = { children };
  if (Array.isArray(block.content)) {
    const [before, after] = splitInline(block.content, offset);
    if (first) patch.content = before;
    else children[index] = { ...block, content: before };
    if (needsTail || after.length || !blocks.length || ['image','file','audio','video','workspacePage','workspaceToc','divider'].includes(blocks.at(-1).type)) {
      inserted.push({ id: crypto.randomUUID(), type: 'paragraph', content: after });
    }
  }
  if (!inserted.length) return false;
  // An empty child paragraph is the insertion slot, not a spacer above the new blocks.
  if (!first && block.type === 'paragraph' && !block.children.length && !children[index].content.length) {
    children.splice(index, 1, ...inserted);
  } else children.splice(index + 1, 0, ...inserted);
  editor.transact(() => {
    editor.updateBlock(parentId, patch);
    editor.setTextCursorPosition(inserted.at(-1).id, 'start');
  });
  return inserted[0].id;
}

export function copyCalloutBlocks(blocks) {
  return blocks.map(block=>({...block,id:crypto.randomUUID(),children:copyCalloutBlocks(block.children ?? [])}));
}

export function moveIntoCallout(editor,position,ids) {
  if (!editor.isEditable || !position || !ids.length) return false;
  const blocks = ids.map(id=>editor.getBlock(id));
  if (blocks.some(block=>!block)) return false;
  // Never remove the drop target or one of its ancestors.
  for (const block of walkBlocks(blocks)) {
    if (block.id===position.parentId || block.id===position.id) return false;
  }
  const box = editor.getBlock(position.parentId);
  if (box?.type!=='workspaceCallout' || (position.id!==box.id && !box.children.some(child=>child.id===position.id))) return false;
  return editor.transact(()=>{
    editor.removeBlocks(ids);
    return insertBlocksAtPosition(editor,position,blocks);
  });
}
