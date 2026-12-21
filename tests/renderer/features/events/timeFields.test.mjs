import test from 'node:test';
import assert from 'node:assert/strict';
import { timePart, updateTimePart } from '../../../../src/renderer/features/events/timeFields.mjs';

test('choosing an exact minute preserves the hour and selecting an hour preserves the minute', () => {
  assert.equal(updateTimePart('09:00', 'minute', '17'), '09:17');
  assert.equal(updateTimePart('09:17', 'hour', '13'), '13:17');
  assert.equal(updateTimePart('23:59', 'minute', '0'), '23:00');
  assert.equal(timePart('13:17', 'hour'), 13);
  assert.equal(timePart('13:17', 'minute'), 17);
});

test('out of range values do not change the current time', () => {
  assert.equal(updateTimePart('09:17', 'minute', '60'), '09:17');
  assert.equal(updateTimePart('09:17', 'hour', '24'), '09:17');
});
