import { recordStorage } from './records.mjs';
import { STORAGE_KEYS, migrateStorage, MIGRATION_KEY, previousStorageKey } from './storageKeys.mjs';
import { createBackup, parseBackup } from '../features/settings/backup.mjs';

export let storage;
let pending;

export function initializeStorage() {
  if (window.moment && !window.momentRecords) throw new Error('Missing desktop storage bridge');
  const db = window.momentRecords && recordStorage(window.momentRecords, {lazyPages:true});
  if (db && !db.needsMigration) {
    storage = db;
  } else {
    const source = window.localStorage;
    pending = db;
    // Read legacy aliases without consuming more localStorage quota during conversion.
    if (db) {
      const migrated = source.getItem(MIGRATION_KEY) === 'true';
      storage = {
        getItem: key => source.getItem(key) ?? (migrated ? null : source.getItem(previousStorageKey(key))),
      };
    } else {
      storage = source;
      migrateStorage(storage);
    }
  }
  // Page headers were validated by recordStorage. Validate blocks on first use.
  const source = db?.pageList ? {getItem: key => key === STORAGE_KEYS.notionPages ? null : db.getItem(key)} : storage;
  const snapshot = JSON.stringify(createBackup(source));
  const data = parseBackup(snapshot);
  if (pending) {
    pending.replace(data, snapshot);
    storage = pending;
    pending = null;
  }
}

export function restoreStorage(data) {
  if (pending) pending.replace(data, JSON.stringify(createBackup(storage)));
  else if (storage.replace) storage.replace(data);
  else throw new Error('Desktop storage unavailable');
}

export function saveCollection(key, items) {
  if (storage.writeCollection) storage.writeCollection(key, items);
  else storage.setItem(key, JSON.stringify(items));
}

export function read(key, fallback) {
  try { return JSON.parse(storage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
