import test from 'node:test';
import assert from 'node:assert/strict';
import { greetings } from '../../../../src/renderer/features/home/greetings.mjs';

test('morning lasts until noon and each greeting changes at its boundary', () => {
  assert.equal(greetings(new Date(2026, 11, 10, 11, 26).getHours())[0], '좋은 오전입니다');
  assert.equal(greetings(9)[0], '좋은 아침입니다');
  assert.equal(greetings(10)[0], '좋은 오전입니다');
  assert.equal(greetings(11)[0], '좋은 오전입니다');
  assert.equal(greetings(12)[0], '좋은 오후입니다');
  assert.equal(greetings(17)[0], '좋은 저녁입니다');
  assert.equal(greetings(22)[0], '오늘 하루도 수고했어요');
  assert.equal(greetings(5)[0], '좋은 아침입니다');
});
