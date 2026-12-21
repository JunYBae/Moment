import test from 'node:test';
import assert from 'node:assert/strict';
import { MIGRATION_KEY, STORAGE_KEYS, migrateStorage, previousStorageKey } from '../../../src/renderer/shared/storageKeys.mjs';

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
}

test('migrates previous values once without overwriting existing data or removing originals', () => {
  const previousEvents = previousStorageKey(STORAGE_KEYS.events);
  const previousMemo = previousStorageKey(STORAGE_KEYS.memo);
  const store = storage({ [previousEvents]: '[{"id":"1"}]', [previousMemo]: '"old"', [STORAGE_KEYS.memo]: '"new"' });
  migrateStorage(store);
  assert.equal(store.getItem(STORAGE_KEYS.events), '[{"id":"1"}]');
  assert.equal(store.getItem(STORAGE_KEYS.memo), '"new"');
  assert.equal(store.getItem(previousEvents), '[{"id":"1"}]');
  assert.equal(store.getItem(MIGRATION_KEY), 'true');
  store.removeItem(STORAGE_KEYS.events);
  migrateStorage(store);
  assert.equal(store.getItem(STORAGE_KEYS.events), null);
});

test('a failed migration can be retried without replacing copied data', () => {
  const store = storage({ [previousStorageKey(STORAGE_KEYS.events)]: '[]', [previousStorageKey(STORAGE_KEYS.memo)]: '"memo"' });
  const write = store.setItem;
  let fail = true;
  store.setItem = (key, value) => { if (key === STORAGE_KEYS.memo && fail) { fail = false; throw new Error('storage full'); } write(key, value); };
  assert.throws(() => migrateStorage(store));
  assert.equal(store.getItem(MIGRATION_KEY), null);
  assert.equal(store.getItem(STORAGE_KEYS.events), '[]');
  migrateStorage(store);
  assert.equal(store.getItem(STORAGE_KEYS.memo), '"memo"');
  assert.equal(store.getItem(MIGRATION_KEY), 'true');
});
