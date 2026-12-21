const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {t,setLanguage,getLanguage,locale} = require('../../src/electron/language.js');

test('language defaults to Korean and does not interpret user text as formatting',()=>{
  assert.equal(getLanguage(),'ko');
  setLanguage('en');
  assert.equal(locale(),'en-US');
  assert.equal(t('{} 수정','한국어 $& {}'), 'Edit 한국어 $& {}');
  assert.equal(t('시작까지 {}분 남음',5),'Starts in 5 min');
  setLanguage('ja');
  assert.equal(locale(),'ja-JP');
  assert.equal(t('시작까지 {}분 남음',5),'開始まであと5分');
  setLanguage('invalid');
  assert.equal(locale(),'ko-KR');
  assert.equal(t('시작까지 {}분 남음',5),'시작까지 5분 남음');
});

test('static Korean UI messages have English and Japanese text with the same placeholders',()=>{
  const source=path.resolve(__dirname,'../../src');
  const keys=new Set();
  for(const file of fs.readdirSync(source,{recursive:true})){
    if (!/\.(jsx|js|mjs|cjs)$/.test(file)) continue;
    const code=fs.readFileSync(path.join(source,file),'utf8');
    for (const [,key] of code.matchAll(/\bt\(['"]([^'"\n]+)['"]\s*[,)]/g)){
      if (/[가-힣]/.test(key)) keys.add(key);
    }
  }
  assert.ok(keys.size>300);
  const count=text=>text.split('{}').length-1;
  for(const language of ['en','ja']){
    setLanguage(language);
    for(const key of keys){
      assert.doesNotMatch(t(key),/[가-힣]/,language+' '+key);
      assert.equal(count(t(key)),count(key),language+' '+key);
    }
  }
  setLanguage('ko');
});
