import { STORAGE_KEYS as keys } from './storageKeys.mjs';

const collections = new Set([keys.events, keys.notionPages, keys.categories]);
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

export function recordStorage(bridge) {
  const initial = bridge.load();
  const rows = new Map(initial);
  // React updates are immutable. Skip serializing unchanged objects.
  const cache = new Map();
  function commit(changes, original) {
    if (changes.size || original !== undefined) bridge.commit({ changes: [...changes], original });
    for (const [id, value] of changes) {
      if (value === null) rows.delete(id);
      else rows.set(id, value);
    }
  }

  function stageCollection(key, items, changes) {
    const previous = cache.get(key) ?? new Map();
    const next = new Map();
    const put = (id, value) => {
      if (rows.get(id) !== value) changes.set(id, value);
      else changes.delete(id);
    };
    for (const item of items) {
      if (next.has(item.id)) throw new Error('Duplicate record ID');
      const old = previous.get(item.id);
      if (old?.item === item) {
        next.set(item.id, old);
        continue;
      }
      const encoded = encode(key, item);
      for (const id of old?.paths ?? []) if (!encoded.has(id)) changes.set(id, null);
      for (const [id, value] of encoded) put(id, value);
      next.set(item.id, { item, paths: [...encoded.keys()] });
    }
    for (const [id, old] of previous) {
      if (!next.has(id)) for (const child of old.paths) changes.set(child, null);
    }
    if (originalOrderChanged(previous, next) || !rows.has(path(key))) {
      put(path(key), JSON.stringify([...next.keys()]));
    } else {
      changes.delete(path(key));
    }
    return next;
  }

  for (const key of collections) {
    if (!rows.has(path(key))) continue;
    const items = decode(key, rows);
    cache.set(key, stageCollection(key, items, new Map()));
  }

  function replace(data, original) {
    const changes = new Map([...rows.keys()].map(id => [id, null]));
    const next = new Map();
    for (const [key, value] of Object.entries(data)) {
      if (value === null) continue;
      if (collections.has(key)) next.set(key, stageCollection(key, JSON.parse(value), changes));
      else changes.set(path(key), value);
    }
    commit(changes, original);
    cache.clear();
    for (const [key, records] of next) cache.set(key, records);
  }

  return {
    needsMigration: initial === null,
    replace,
    getItem(key) {
      if (cache.has(key)) return JSON.stringify([...cache.get(key).values()].map(record => record.item));
      return rows.get(path(key)) ?? null;
    },
    writeCollection(key, items) {
      if (!collections.has(key)) throw new Error('Unknown collection');
      const changes = new Map();
      const next = stageCollection(key, items, changes);
      commit(changes);
      cache.set(key, next);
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
