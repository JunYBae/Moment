import { t } from '../../shared/i18n.mjs';
import { daysBetween } from '../events/dateRange.mjs';
import { blockText, copyBlocks, isRichBlock, pageLinks, pageLinkBlock, walkBlocks } from './notionContent.mjs';

export { safeWebUrl } from './notionContent.mjs';

export const BLOCK_TYPES = {
  text: '텍스트', h1: '제목 1', h2: '제목 2', h3: '제목 3',
  bullet: '글머리 기호', numbered: '번호 목록', todo: '할 일', toggle: '접기',
  quote: '인용', callout: '강조 상자', code: '코드', divider: '구분선',
  bookmark: '웹 링크', image: '이미지 URL', page: '페이지 링크',
};

export const PROPERTY_TYPES = {
  text: '텍스트', number: '숫자', status: '상태', date: '날짜', checkbox: '체크박스', url: 'URL',
  select: '선택', relation: '페이지 관계',
};

export const DATABASE_VIEWS = { table: '표', board: '보드', list: '목록', calendar: '달력', gallery: '갤러리', timeline: '타임라인' };
export const STATUSES = ['예정', '진행 중', '완료'];

const id = () => globalThis.crypto.randomUUID();
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const uniqueIds = (items) => new Set(items.map((item) => item.id)).size === items.length;
const hasId = (value) => typeof value === 'string' && value.length > 0;
const textOrEmpty = (value) => value == null || typeof value === 'string';
const searchableText = new WeakMap();
const searchBodyText = new WeakMap();
const databaseCollator = new Intl.Collator('ko');

function isBlock(block) {
  if (!object(block) || !hasId(block.id)) return false;
  return isRichBlock(block) || (!Object.hasOwn(block, 'children') && Object.hasOwn(BLOCK_TYPES, block.type)
    && typeof block.text === 'string' && textOrEmpty(block.targetId)
    && (block.checked == null || typeof block.checked === 'boolean'));
}

function isDocument(blocks) {
  if (!Array.isArray(blocks)) return false;
  const ids = new Set();
  for (const block of walkBlocks(blocks)) {
    if (!isBlock(block) || ids.has(block.id)) return false;
    ids.add(block.id);
  }
  return true;
}

function isDatabase(database) {
  return object(database)
    && Object.hasOwn(DATABASE_VIEWS, database.view)
    && Array.isArray(database.properties)
    && database.properties.every((property) => object(property) && hasId(property.id)
      && typeof property.name === 'string' && Object.hasOwn(PROPERTY_TYPES, property.type)
      && (property.type !== 'select' || (Array.isArray(property.options)
        && property.options.every((option) => typeof option === 'string' && option.length > 0)
        && new Set(property.options).size === property.options.length)))
    && uniqueIds(database.properties)
    && textOrEmpty(database.sortBy)
    && textOrEmpty(database.statusFilter)
    && textOrEmpty(database.query)
    && (database.descending == null || typeof database.descending === 'boolean');
}

export function isPageEmoji(value) {
  return typeof value === 'string' && /^\p{RGI_Emoji}$/v.test(value);
}

function isPage(page) {
  return object(page) && hasId(page.id) && typeof page.title === 'string'
    && (page.blocks === undefined
      ? typeof page.body === 'string'
      : isDocument(page.blocks))
    && textOrEmpty(page.parentId)
    && (page.emoji == null || isPageEmoji(page.emoji))
    && (page.favorite == null || typeof page.favorite === 'boolean')
    && (page.trashed == null || typeof page.trashed === 'boolean')
    && textOrEmpty(page.updatedAt)
    && (page.database == null || isDatabase(page.database))
    && (page.values == null || (object(page.values) && Object.values(page.values)
      .every((value) => typeof value === 'string' || typeof value === 'boolean')));
}

export function isNotionPages(pages) {
  if (!Array.isArray(pages) || !pages.every(isPage) || !uniqueIds(pages)) return false;
  const byId = indexPages(pages);
  const resolved = new Set();
  for (const page of pages) {
    const chain = new Set();
    for (let currentId = page.id; currentId != null && !resolved.has(currentId); currentId = byId.get(currentId).parentId) {
      if (chain.has(currentId) || !byId.has(currentId)) return false;
      chain.add(currentId);
    }
    for (const currentId of chain) resolved.add(currentId);
  }
  return true;
}

export function makeBlock(type = 'text', text = '') {
  return { id: id(), type, text, ...(type === 'todo' ? { checked: false } : {}) };
}

export function makeProperty(name, type, options = []) {
  return { id: id(), name, type, ...(type === 'select' ? { options } : {}) };
}

export function makePage({ title = '', parentId = null, blocks = [makeBlock()], database = null, values = {} } = {}) {
  return { id: id(), title, parentId, blocks, database, values, favorite: false, updatedAt: new Date().toISOString() };
}

export function loadNotionPages(saved, {strict = false} = {}) {
  if (!isNotionPages(saved)) {
    if (strict) throw new Error('Invalid page metadata');
    return [];
  }
  return saved.map(({ body, trashed, ...page }) => ({
    parentId: null, favorite: false, database: null, values: {},
    ...page, values: page.values ?? {},
    blocks: page.blocks ?? [{ id: 'original-text', type: 'text', text: body }],
  }));
}

export function pageTitle(page) {
  return page.title.trim() || t('제목 없음');
}

export function indexPages(pages) {
  return new Map(pages.map((page) => [page.id, page]));
}

export function groupChildren(pages) {
  const groups = new Map();
  for (const page of pages) {
    const children = groups.get(page.parentId) ?? [];
    children.push(page);
    groups.set(page.parentId, children);
  }
  return groups;
}

export function reorderPage(pages, id, targetId, position) {
  const byId = indexPages(pages);
  const page = byId.get(id);
  const anchor = byId.get(targetId);
  if (!page || id === targetId || (!anchor && targetId !== null)) return pages;
  const inside = position === 'inside';
  const after = position === 'after';
  if ((!inside && !after && position !== 'before') || (inside && !anchor)) return pages;
  // A null anchor means the beginning/end of the top-level list.
  const parentId = inside ? targetId : anchor?.parentId ?? null;
  for (let parent = byId.get(parentId); parent; parent = byId.get(parent.parentId)) {
    if (parent.id === id) return pages;
  }
  const siblings = pages.filter(item => item.parentId === parentId);
  const slot = inside || !anchor ? (after ? siblings.length : 0)
    : siblings.indexOf(anchor) + Number(after);
  if (page.parentId !== parentId) {
    // Move only the branch root. Descendants and explicit document links keep their IDs.
    const result = pages.filter(item => item !== page);
    const offset = siblings[slot] ? result.indexOf(siblings[slot]) : result.length;
    result.splice(offset, 0, { ...page, parentId });
    return result;
  }
  // Only replace sibling slots for a reorder within one level.
  const from = siblings.indexOf(page);
  const to = slot - Number(from < slot);
  if (from === to) return pages;
  siblings.splice(from, 1);
  siblings.splice(to, 0, page);
  let i = 0;
  return pages.map(item => item.parentId === page.parentId ? siblings[i++] : item);
}

export function subtreeIds(groups, rootId) {
  const found = new Set();
  const pending = [rootId];
  while (pending.length) {
    const current = pending.pop();
    if (found.has(current)) continue;
    found.add(current);
    for (const child of groups.get(current) ?? []) pending.push(child.id);
  }
  return found;
}

export function deletePageTree(pages, pageId) {
  if (!pages.some((page) => page.id === pageId)) return pages;
  const deleted = subtreeIds(groupChildren(pages), pageId);
  return pages.filter((page) => !deleted.has(page.id));
}

export function pageAncestors(byId, page) {
  const result = [];
  for (let parent = byId.get(page.parentId); parent; parent = byId.get(parent.parentId)) result.push(parent);
  return result.reverse();
}

export function updatePage(pages, pageId, changes) {
  return pages.map((page) => page.id === pageId ? { ...page, ...changes, updatedAt: new Date().toISOString() } : page);
}

export function insertChildPage(pages, parentId, child, parentBlocks) {
  const parent = pages.find((page) => page.id === parentId);
  if (!parent || child.parentId !== parentId || pages.some((page) => page.id === child.id)) return pages;
  const blocks = parentBlocks ?? [...parent.blocks, pageLinkBlock(child.id, pageTitle(child))];
  return [child, ...updatePage(pages, parentId, { blocks })];
}

export function copyPageTree(pages, pageId) {
  const byId = indexPages(pages);
  const originals = subtreeIds(groupChildren(pages), pageId);
  const ids = new Map(Array.from(originals, (originalId) => [originalId, id()]));
  const root = byId.get(pageId);
  if (!root) return [];
  return [root, ...pages.filter((page) => page.id !== pageId && originals.has(page.id))].map((page) => {
    const values = { ...page.values };
    const schema = byId.get(page.parentId)?.database?.properties ?? [];
    for (const property of schema) {
      if (property.type === 'relation' && ids.has(values[property.id])) values[property.id] = ids.get(values[property.id]);
    }
    return {
      ...page,
      id: ids.get(page.id),
      title: page.id === pageId ? t('{} 사본',pageTitle(page)) : page.title,
      parentId: ids.get(page.parentId) ?? page.parentId,
      favorite: false,
      updatedAt: new Date().toISOString(),
      values,
      blocks: copyBlocks(page.blocks, ids),
    };
  });
}

// Only original, unedited page objects use the SQLite projections. An immutable
// edit materializes blocks and the new object uses its own in-memory content.
const deferred = new WeakMap();

export function deferBlocks(page, read, info) {
  deferred.set(page, info);
  Object.defineProperty(page, 'blocks', {
    enumerable:true, configurable:true,
    get() {
      const blocks = read();
      if (!isDocument(blocks)) throw new Error('Invalid page blocks');
      Object.defineProperty(page, 'blocks', { value:blocks, enumerable:true });
      deferred.delete(page);
      return blocks;
    },
  });
}

export function hasDeferredBlocks(page) {
  return deferred.has(page);
}

export function linksTo(page, target) {
  const info = deferred.get(page);
  return info ? !!info.links?.has(target) : pageLinks(page.blocks).has(target);
}

export function indexedChecks(page) {
  return deferred.get(page)?.checks;
}

function projectText(pages, preview) {
  const pending = new Map();
  for (const page of pages) {
    const info = deferred.get(page);
    if (!info || (preview ? info.preview !== undefined : searchableText.has(page))) continue;
    pending.set(page.id, page);
  }
  if (!pending.size) return;
  const { pageText } = deferred.get(pending.values().next().value);
  const text = new Map(pageText([...pending.keys()], preview));
  for (const [id, page] of pending) {
    const value = text.get(id) ?? '';
    if (preview) deferred.get(page).preview = value;
    else searchableText.set(page, searchText(page, value));
  }
}

function searchText(page, body) {
  return [page.title, body, ...Object.values(page.values)].join(' ').toLocaleLowerCase();
}

export function galleryPreviews(pages) {
  projectText(pages, true);
  return pages.map(page => deferred.get(page)?.preview ?? page.blocks.map(blockText).find(text => text.trim()));
}

export function searchPages(pages, query) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return pages;
  projectText(pages, false);
  return pages.filter((page) => {
    if (!searchableText.has(page)) {
      if (!searchBodyText.has(page.blocks)) {
        searchBodyText.set(page.blocks, Array.from(walkBlocks(page.blocks), blockText).join(' '));
      }
      const text = searchText(page, searchBodyText.get(page.blocks));
      searchableText.set(page, text);
    }
    const text = searchableText.get(page);
    return terms.every((term) => text.includes(term));
  });
}

export function makeDatabasePage(parentId = null) {
  return makePage({ parentId, title: t('새 데이터베이스'), database: makeDatabase(), blocks: [] });
}

export function removeDatabaseProperty(pages, databaseId, propertyId) {
  const database = pages.find(page => page.id === databaseId)?.database;
  if (!database?.properties.some(property => property.id === propertyId)) return pages;
  const next = { ...database, properties: database.properties.filter(property => property.id !== propertyId) };
  if (database.sortBy === propertyId) {
    next.sortBy = '';
    next.descending = false;
  }
  if (database.properties.find(property => property.type === 'status')?.id === propertyId) {
    next.statusFilter = '';
  }
  // Copies of a database can share property IDs. Only edit its direct rows.
  const updatedAt = new Date().toISOString();
  return pages.map(page => {
    if (page.id === databaseId) return { ...page, database: next, updatedAt };
    if (page.parentId !== databaseId || !Object.hasOwn(page.values ?? {}, propertyId)) return page;
    const values = { ...page.values };
    delete values[propertyId];
    return { ...page, values };
  });
}

export function makeDatabase() {
  return {
    view: 'table', sortBy: '', descending: false, statusFilter: '', query: '',
    properties: [makeProperty(t('상태'), 'status'), makeProperty(t('날짜'), 'date')],
  };
}

export function databaseRows(database, rows) {
  const status = database.statusFilter && database.properties.find((property) => property.type === 'status');
  const allowed = status
    ? rows.filter((row) => (row.values[status.id] || STATUSES[0]) === database.statusFilter)
    : rows;
  const matching = database.query ? searchPages(allowed, database.query) : allowed;
  if (!database.sortBy) return matching;
  const property = database.properties.find((item) => item.id === database.sortBy);
  const numeric = database.sortBy !== 'title' && property?.type === 'number';
  const keyFor = database.sortBy === 'title' ? pageTitle
    : (row) => (numeric ? Number : String)(row.values[database.sortBy] ?? '');
  const compare = numeric ? (left, right) => left - right : databaseCollator.compare;
  const direction = database.descending ? -1 : 1;
  return matching.map((row) => ({ row, key: keyFor(row) }))
    .sort((left, right) => direction * compare(left.key, right.key))
    .map(({ row }) => row);
}

export function timelineSpan(start, end, first, last) {
  if (typeof start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
  const finish = typeof end === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(end) && end >= start ? end : start;
  if (start > last || finish < first) return null;
  return {
    start: daysBetween(first, start < first ? first : start),
    end: daysBetween(first, finish > last ? last : finish),
  };
}
