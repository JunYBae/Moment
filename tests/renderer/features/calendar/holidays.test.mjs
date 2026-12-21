import test from 'node:test';
import assert from 'node:assert/strict';
import { holiday } from '../../../../src/renderer/features/calendar/holidays.mjs';
import { setLanguage } from '../../../../src/renderer/shared/i18n.mjs';

test('only Korean shows holidays, even after switching with a cached year', () => {
  try {
    for (const [code, label] of [
      ['ko','어린이날 · 부처님오신날'],
      ['en',undefined],
      ['ja',undefined],
      ['ko','어린이날 · 부처님오신날'],
    ]) {
      setLanguage(code);
      assert.equal(holiday('2025-05-05'),label);
      assert.equal(holiday('2025-05-08'),undefined);
      for (const [date,name] of [['2025-05-06','대체공휴일'],['2025-01-28','설날 연휴'],['2025-12-25','성탄절']]) {
        assert.equal(holiday(date),code==='ko'?name:undefined);
      }
    }
  } finally { setLanguage('ko'); }
});
