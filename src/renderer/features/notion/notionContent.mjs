const RICH_TYPES = new Set([
  'audio', 'bulletListItem', 'checkListItem', 'codeBlock', 'divider', 'file', 'heading', 'image',
  'numberedListItem', 'paragraph', 'quote', 'table', 'toggleListItem', 'video', 'workspacePage', 'workspaceCallout', 'workspaceToc',
]);

const INLINE_TYPES = new Set(['paragraph', 'heading', 'bulletListItem', 'numberedListItem', 'checkListItem', 'quote', 'toggleListItem', 'workspaceCallout']);
const MEDIA_TYPES = new Set(['audio', 'file', 'image', 'video']);
const BOOLEAN_STYLES = new Set(['bold', 'italic', 'underline', 'strike', 'code']);
const STRING_STYLES = new Set(['textColor', 'backgroundColor']);
const documentLinks = new WeakMap();
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const scalarRecord = (value) => object(value) && Object.values(value).every((item) => ['string', 'number', 'boolean'].includes(typeof item));

export function safeWebUrl(text) {
  try {
    const url = new URL(text);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

const styledText = (text, styles = {}) => ({ type: 'text', text, styles });
const isStyledText = (part) => object(part) && part.type === 'text' && typeof part.text === 'string'
  && object(part.styles) && Object.entries(part.styles).every(([key, value]) =>
    (BOOLEAN_STYLES.has(key) && typeof value === 'boolean') || (STRING_STYLES.has(key) && typeof value === 'string'));
const isInline = (content) => Array.isArray(content) && content.every((part) => object(part) && (
  isStyledText(part) || (part.type === 'link' && typeof part.href === 'string' && Array.isArray(part.content) && part.content.every(isStyledText))
));

function isTableCell(cell) {
  return isInline(cell) || (object(cell) && cell.type === 'tableCell' && scalarRecord(cell.props) && isInline(cell.content));
}

function isTable(content) {
  return object(content) && content.type === 'tableContent' && Array.isArray(content.rows) && content.rows.length > 0
    && content.rows.every((row) => object(row) && Array.isArray(row.cells) && row.cells.length > 0 && row.cells.every(isTableCell));
}

export function isRichBlock(block) {
  if (!object(block) || !RICH_TYPES.has(block.type) || !scalarRecord(block.props) || !Array.isArray(block.children)) return false;
  if (block.type === 'table') return isTable(block.content);
  if (block.type === 'codeBlock') return typeof block.content === 'string' || isInline(block.content);
  if (INLINE_TYPES.has(block.type)) return isInline(block.content);
  return block.content === undefined;
}

export function* walkBlocks(blocks) {
  for (const block of blocks) {
    yield block;
    if (Array.isArray(block?.children)) yield* walkBlocks(block.children);
  }
}

function inlineText(content) {
  if (typeof content === 'string') return content;
  return content.map((part) => part.type === 'link' ? inlineText(part.content) : part.text).join('');
}

export function blockText(block) {
  if (typeof block.text === 'string') return block.text;
  if (Array.isArray(block.content) || typeof block.content === 'string') return inlineText(block.content);
  if (block.type === 'table') return block.content.rows.map((row) =>
    row.cells.map((cell) => inlineText(Array.isArray(cell) ? cell : cell.content)).join(' ')).join('\n');
  return block.props?.label || block.props?.caption || block.props?.name || '';
}

export function documentHeadings(blocks) {
  const headings = [];
  for (const block of walkBlocks(blocks)) {
    const level = block.type === 'heading' ? (block.props.level ?? 1)
      : /^h[1-3]$/.test(block.type) ? Number(block.type[1]) : null;
    if (![1, 2, 3].includes(level)) continue;
    const title = blockText(block).trim();
    if (title) headings.push({ id: block.id, level, title });
  }
  return headings;
}

export function linkedPageId(block) {
  if (block.type === 'workspacePage') return block.props.targetId;
  return block.type === 'page' ? block.targetId : undefined;
}

export function pageLinks(blocks) {
  if (!documentLinks.has(blocks)) {
    const links = new Set();
    for (const block of walkBlocks(blocks)) {
      const target = linkedPageId(block);
      if (target) links.add(target);
    }
    documentLinks.set(blocks, links);
  }
  return documentLinks.get(blocks);
}

export function copyBlocks(blocks, pageIds) {
  return blocks.map((block) => {
    const id = crypto.randomUUID();
    const target = linkedPageId(block);
    const copiedTarget = pageIds.get(target) ?? target;
    if (block.type === 'workspacePage') {
      return { ...block, id, props: { ...block.props, targetId: copiedTarget ?? '' }, children: copyBlocks(block.children, pageIds) };
    }
    if (isRichBlock(block)) return { ...block, id, children: copyBlocks(block.children, pageIds) };
    return { ...block, id, ...(target ? { targetId: copiedTarget } : {}) };
  });
}

export function pageLinkBlock(targetId = '', label = '') {
  return { id: crypto.randomUUID(), type: 'workspacePage', props: { targetId, label }, children: [] };
}

function legacyInline(text) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|~~[^~\n]+~~|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\([^)\n]+\))/g);
  return parts.flatMap((part, index) => {
    if (!part) return [];
    if (index % 2 === 0) return [styledText(part)];
    if (part.startsWith('**')) return [styledText(part.slice(2, -2), { bold: true })];
    if (part.startsWith('~~')) return [styledText(part.slice(2, -2), { strike: true })];
    if (part.startsWith('`')) return [styledText(part.slice(1, -1), { code: true })];
    if (part.startsWith('*')) return [styledText(part.slice(1, -1), { italic: true })];
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    const url = safeWebUrl(link[2]);
    return url ? [{ type: 'link', href: url, content: [styledText(link[1])] }] : [styledText(part)];
  });
}

export function toEditorBlocks(blocks) {
  if (!blocks.length) return [{ type: 'paragraph' }];
  return blocks.map((block) => {
    if (isRichBlock(block)) {
      const inlineImage = block.type === 'image' && /^data:image\/(?:jpeg|png|gif|webp);base64,[a-z0-9+/=]+$/i.test(block.props.url);
      if (MEDIA_TYPES.has(block.type) && block.props.url && !inlineImage && !/^moment-media:\/\/local\/[a-f0-9]{64}\.[a-z0-9]{2,5}$/.test(block.props.url) && !safeWebUrl(block.props.url)) {
        return { id: block.id, type: 'paragraph', content: styledContent(block.props.url), children: toChildren(block) };
      }
      return { ...block, content: safeContent(block.content), children: toChildren(block) };
    }
    const { id, text, type } = block;
    const base = { id, props: {}, children: [] };
    const content = legacyInline(text);
    if (type === 'page') return { ...base, type: 'workspacePage', props: { targetId: block.targetId ?? '', label: text } };
    if (type === 'divider') return { ...base, type: 'divider' };
    if (type === 'code') return { ...base, type: 'codeBlock', content: styledContent(text) };
    if (type === 'image' && safeWebUrl(text)) return { ...base, type: 'image', props: { url: text } };
    if (type === 'bookmark' && safeWebUrl(text)) {
      return { ...base, type: 'paragraph', content: [{ type: 'link', href: text, content: [styledText(text)] }] };
    }
    if (['h1', 'h2', 'h3'].includes(type)) return { ...base, type: 'heading', props: { level: Number(type[1]) }, content };
    if (type === 'toggle') {
      const [title, ...details] = text.split('\n');
      return { ...base, type: 'toggleListItem', content: legacyInline(title),
        children: details.length ? [{ type: 'paragraph', content: legacyInline(details.join('\n')) }] : [] };
    }
    const localToRich = { bullet: 'bulletListItem', numbered: 'numberedListItem', todo: 'checkListItem', quote: 'quote', callout: 'workspaceCallout' };
    return { ...base, type: localToRich[type] ?? 'paragraph', props: type === 'todo' ? { checked: Boolean(block.checked) } : {}, content };
  });
}

function safeInline(parts) {
  return parts.flatMap((part) => part.type === 'link' && !safeWebUrl(part.href) ? part.content : [part]);
}

function safeContent(content) {
  if (Array.isArray(content)) return safeInline(content);
  if (content?.type !== 'tableContent') return content;
  return { ...content, rows: content.rows.map((row) => ({
    cells: row.cells.map((cell) => Array.isArray(cell) ? safeInline(cell) : { ...cell, content: safeInline(cell.content) }),
  })) };
}

function styledContent(text) {
  return text ? [styledText(text)] : [];
}

function toChildren(block) {
  return block.children.length ? toEditorBlocks(block.children) : [];
}
