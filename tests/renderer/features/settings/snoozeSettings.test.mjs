import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSnoozeMinutes, saveSnoozeMinutes } from '../../../../src/renderer/features/settings/snoozeSettings.mjs';

test('snooze setting persists and invalid or unavailable storage falls back to five minutes', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(loadSnoozeMinutes(storage), 5);
  saveSnoozeMinutes(storage, 12);
  assert.equal(loadSnoozeMinutes(storage), 12);
  saveSnoozeMinutes(storage, 61);
  assert.equal(loadSnoozeMinutes(storage), 5);
  assert.equal(loadSnoozeMinutes({ getItem: () => { throw new Error('unavailable'); } }), 5);
});
