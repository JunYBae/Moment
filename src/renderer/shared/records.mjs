import { STORAGE_KEYS as keys } from './storageKeys.mjs';

import { deferBlocks, loadNotionPages } from '../features/notion/notionPages.mjs';

const collections = new Set([keys.events, keys.notionPages, keys.categories, keys.rules]);
const path = (...parts) => JSON.stringify(parts);

function parts(key, item) {
  const fields = [];
  if (key === keys.events && item.exceptions) {
    fields.push(['exceptions', Object.entries(item.exceptions)]);
  }
  if (key === keys.notionPages && Array.isArray(item.blocks)) {
    fields.push(['blocks', item.blocks.map(block => [block.id, block])]);
  }
  return fields;
}

function originalOrderChanged(previous, next) {
  if (previous.size !== next.size) return true;
  const ids = previous.keys();
  for (const id of next.keys()) if (ids.next().value !== id) return true;
  return false;
}

function encode(key, item) {
  const header = { ...item };
  const rows = new Map();
  for (const [field, entries] of parts(key, item)) {
    header[field] = entries.map(([id]) => id);
    for (const [id, child] of entries) {
      rows.set(path(key, item.id, field, id), JSON.stringify(child));
    }
  }
  rows.set(path(key, item.id), JSON.stringify(header));
  return rows;
}

function decode(key, rows) {
  const read = (...fields) => JSON.parse(rows.get(path(key, ...fields)));
  return read().map(id => {
    const item = read(id);
    if (item.id !== id) throw new Error('Invalid record ID');
    if (key === keys.events && item.exceptions) {
      item.exceptions = Object.fromEntries(item.exceptions.map(date => [date, read(id, 'exceptions', date)]));
    }
    if (key === keys.notionPages && Array.isArray(item.blocks)) {
      item.blocks = item.blocks.map(blockId => read(id, 'blocks', blockId));
    }
    return item;
  });
}

export function recordStorage(bridge, { lazyPages = false } = {}) {
  const index = lazyPages ? bridge.loadIndex() : null;
  const initial = lazyPages ? index?.rows ?? null : bridge.load();
  const rows = new Map(initial);
  // The immutable UI cache can still contain undoable links cleared by an FK
  // action. Read the persisted snapshot lazily for backups after edits.
  let persisted = rows;
  // React updates are immutable. Skip serializing unchanged objects.
  const cache = new Map();
  function commit(changes, original, replaceAll = false, outlookCategories) {
    if (changes.size || original !== undefined || replaceAll || outlookCategories?.length) bridge.commit({ changes: [...changes], original, replaceAll, ...(outlookCategories?.length ? {outlookCategories} : {}) });
    if (replaceAll) rows.clear();
    for (const [id, value] of changes) {
      if (value === null) rows.delete(id);
      else rows.set(id, value);
    }
    if (replaceAll) persisted = rows;
  }

  function restorePageLinks(changes) {
    const added = new Set();
    const blocks = new Map();
    function ids(block, result = new Set()) {
      result.add(block.id);
      for (const child of block.children ?? []) ids(child,result);
      return result;
    }
    for (const [key, value] of changes) {
      const [,pageId,field] = JSON.parse(key);
      if (!pageId || value === null) continue;
      if (!field && !rows.has(key)) added.add(pageId);
      if (field !== 'blocks') continue;
      const old = rows.has(key) ? ids(JSON.parse(rows.get(key))) : new Set();
      for (const id of ids(JSON.parse(value))) if (!old.has(id)) {
        if (!blocks.has(pageId)) blocks.set(pageId,new Set());
        blocks.get(pageId).add(id);
      }
    }
    if (!added.size && !blocks.size) return;
    const restored = item => added.has(item.pageId) || blocks.get(item.pageId)?.has(item.blockId);
    // Undo may restore a page or block without changing the referring objects.
    for (const { item } of cache.get(keys.events)?.values() ?? []) {
      if (restored(item)) {
        const key = path(keys.events,item.id);
        changes.set(key,rows.get(key));
      }
      for (const [date,patch] of Object.entries(item.exceptions ?? {})) {
        if (!restored(patch)) continue;
        const key = path(keys.events,item.id,'exceptions',date);
        changes.set(key,rows.get(key));
      }
    }
    if (!added.size) return;
    for (const { item } of cache.get(keys.notionPages)?.values() ?? []) {
      const key = path(keys.notionPages,item.id);
      if (!changes.has(key) && Object.values(item.values ?? {}).some(value=>added.has(value))) {
        if (index) void item.blocks;
        changes.set(key,rows.get(key));
      }
    }
  }

  function stageCollection(key, items, changes, replaceAll = false) {
    const previous = (!replaceAll && cache.get(key)) || new Map();
    const next = new Map();
    const put = (id, value) => {
      if (replaceAll || rows.get(id) !== value) changes.set(id, value);
      else changes.delete(id);
    };
    for (const item of items) {
      if (next.has(item.id)) throw new Error('Duplicate record ID');
      const old = previous.get(item.id);
      if (old?.item === item) {
        next.set(item.id, old);
        continue;
      }
      if (index && key === keys.notionPages && old) void old.item.blocks;
      const encoded = encode(key, item);
      for (const id of old?.paths ?? []) if (!encoded.has(id)) changes.set(id, null);
      for (const [id, value] of encoded) put(id, value);
      next.set(item.id, { item, paths: [...encoded.keys()] });
    }
    for (const [id, old] of previous) {
      if (next.has(id)) continue;
      // Undo must still have the subtree after SQLite cascades the deletion.
      if (index && key === keys.notionPages) void old.item.blocks;
      for (const child of old.paths) changes.set(child, null);
    }
    if (replaceAll || originalOrderChanged(previous, next) || !rows.has(path(key))) {
      put(path(key), JSON.stringify([...next.keys()]));
    } else {
      changes.delete(path(key));
    }
    return next;
  }

  function initializePages(headers) {
    const links = new Map(), checks = new Map();
    for (const {page_id, target} of index.links) {
      if (!links.has(page_id)) links.set(page_id, new Set());
      links.get(page_id).add(target);
    }
    for (const {page_id, id, done} of index.checks) {
      if (!checks.has(page_id)) checks.set(page_id, new Map());
      checks.get(page_id).set(id, {id,done:!!done});
    }
    const records = new Map();
    const pages = loadNotionPages(headers, {strict:true});
    for (const [i, page] of pages.entries()) {
      const id = page.id;
      const raw = headers[i];
      const header = path(keys.notionPages,id);
      const record = {item:page, paths:[header]};
      records.set(id,record);
      deferBlocks(page, () => {
        const blocks = bridge.pageBlocks(id);
        // The original paths are needed by the diff writer when a root is removed.
        if (raw.blocks) {
          const original = encode(keys.notionPages, {...raw,blocks});
          for (const [key,value] of original) rows.set(key,value);
          record.paths = [...original.keys()];
        }
        return blocks;
      }, {links:links.get(id), checks:checks.get(id) ?? emptyChecks, pageText:bridge.pageText});
    }
    cache.set(keys.notionPages,records);
    return pages;
  }

  const emptyChecks = new Map();
  let pageList = [];
  for (const key of collections) {
    if (!rows.has(path(key))) continue;
    const items = decode(key, rows);
    if (index && key === keys.notionPages) pageList = initializePages(items);
    else cache.set(key, stageCollection(key, items, new Map()));
  }

  function replace(data, original) {
    // Restore sends a complete snapshot so the main process can verify the
    // relational round trip before committing, even for unchanged IDs.
    const changes = new Map();
    const next = new Map();
    for (const [key, value] of Object.entries(data)) {
      if (value === null) continue;
      if (collections.has(key)) next.set(key, stageCollection(key, JSON.parse(value), changes, true));
      else changes.set(path(key), value);
    }
    commit(changes, original, true);
    cache.clear();
    if (index) pageList = loadNotionPages(JSON.parse(data[keys.notionPages] ?? "[]"));
    for (const [key, records] of next) cache.set(key, records);
  }

  return {
    needsMigration: initial === null,
    pageList: index ? () => pageList : undefined,
    replace,
    getItem(key) {
      if (index && key === keys.notionPages && cache.has(key)) {
        // Backups must include unopened pages and the persisted FK state.
        return JSON.stringify(decode(key, new Map(bridge.load())));
      }
      if (cache.has(key)) {
        if (persisted === rows) return JSON.stringify([...cache.get(key).values()].map(record => record.item));
        persisted ??= new Map(index ? bridge.loadIndex().rows : bridge.load());
        return JSON.stringify(decode(key,persisted));
      }
      return rows.get(path(key)) ?? null;
    },
    writeClassification(groups, outlookCategories, enabled) {
      const changes = new Map(), next = new Map();
      for (const [key,items] of Object.entries(groups)) {
        if (![keys.categories,keys.rules,keys.events].includes(key)) throw Error('Invalid classification group');
        next.set(key,stageCollection(key,items,changes));
      }
      if (typeof enabled==='boolean') changes.set(path(keys.rulesEnabled),String(enabled));
      commit(changes,undefined,false,outlookCategories);
      for (const [key,items] of next) cache.set(key,items);
      if (changes.size) persisted=null;
    },
    writeCollection(key, items) {
      if (!collections.has(key)) throw new Error('Unknown collection');
      const changes = new Map();
      const next = stageCollection(key, items, changes);
      if (key === keys.notionPages) restorePageLinks(changes);
      commit(changes);
      if (changes.size) persisted = null;
      cache.set(key, next);
      if (index && key === keys.notionPages) pageList = items;
    },
    setItem(key, value) {
      if (collections.has(key)) return this.writeCollection(key, JSON.parse(value));
      const id = path(key);
      if (rows.get(id) !== String(value)) commit(new Map([[id, String(value)]]));
    },
    removeItem(key) {
      if (collections.has(key)) throw new Error('Use replace to clear collections');
      const id = path(key);
      if (rows.has(id)) commit(new Map([[id, null]]));
    },
  };
}
