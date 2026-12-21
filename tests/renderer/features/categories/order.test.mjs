import test from 'node:test';
import assert from 'node:assert/strict';
import { moveCategory } from '../../../../src/renderer/features/categories/order.mjs';

test('reordering preserves category objects and moves correctly in both directions', () => {
  const original = [{ id: 'violet', name: '기본' }, { id: 'work', name: '업무' }, { id: 'personal', name: '개인' }];
  const movedDown = moveCategory(original, 'violet', 'personal');
  assert.deepEqual(movedDown.map((item) => item.id), ['work', 'personal', 'violet']);
  assert.deepEqual(original.map((item) => item.id), ['violet', 'work', 'personal']);
  assert.equal(movedDown[2], original[0]);
  assert.deepEqual(moveCategory(movedDown, 'violet', 'work').map((item) => item.id), ['violet', 'work', 'personal']);
});

test('unknown or identical targets do not change the list', () => {
  const original = [{ id: 'violet' }, { id: 'work' }];
  assert.equal(moveCategory(original, 'missing', 'work'), original);
  assert.equal(moveCategory(original, 'violet', 'missing'), original);
  assert.equal(moveCategory(original, 'violet', 'violet'), original);
});
