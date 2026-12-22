import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, finderSource, searchIndex } from '../../../../src/renderer/features/layout/finderSearch.mjs';

test('finder sends only note titles and properties, never accessing lazy bodies', () => {
  const pages = [{title:'업무 기록', values:{state:'Review'}, body:'숨긴문장',
    get blocks() { throw Error('body read'); }}];
  const source = finderSource([],pages);
  assert.deepEqual(structuredClone(source).pages,[{title:'업무 기록',values:{state:'Review'}}]);
  const index = buildIndex(source);
  assert.deepEqual(searchIndex(index,'숨긴문장'),[]);
  assert.deepEqual(searchIndex(index,'  기  REVIEW '),[0]);
  assert.deepEqual(searchIndex(index,'   '),[]);
});

test('finder keeps event, TODO and note order, searches notes and dates but skips legacy URL fields', () => {
  const rows = buildIndex(finderSource([
    {title:'회의',date:'2026-12-17',note:'Review',link:'https://example.test'},
    {title:'할 일',date:null,note:'회의',due:'2026-12-18'},
  ], [{title:'회의'}]));
  assert.deepEqual(searchIndex(rows,'회의'),[0,1,2]);
  assert.deepEqual(searchIndex(rows,'review 12-17'),[0]);
  assert.deepEqual(searchIndex(rows,'example.test'),[]);
  assert.deepEqual(searchIndex(rows,'12-18'),[1]);
});

test('finder keeps edited recurring occurrences and ignores deleted or completion-only patches', () => {
  const rows = buildIndex(finderSource([{id:'a',date:'2026-12-01',title:'정기',recurrence:{unit:'day'},
    exceptions:{'2026-12-02':{title:'변경'},'2026-12-03':{deleted:true,title:'변경'},'2026-12-04':{done:true}}}],[]));
  assert.deepEqual(searchIndex(rows,'정기'),[0]);
  const result = searchIndex(rows,'변경');
  assert.equal(result.length,1);
  assert.equal(result[0].id,'a::2026-12-02');
  assert.equal(result[0].seriesId,'a');
});
