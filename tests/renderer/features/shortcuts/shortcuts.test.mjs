import test from 'node:test';
import assert from 'node:assert/strict';
import {orderedFavorites,applyFavoriteOrder,moveRelative,validIcon,validColor,validTarget,moveItem,removeGroup} from '../../../../src/renderer/features/shortcuts/shortcuts.mjs';

test('only local folders, supported files and http(s) links are accepted',()=>{
  for(const target of ['javascript:x','file:///C:/file','data:text/plain,hello','https://a:b@host','ftp://host'])
    assert.equal(validTarget('url',target),false,target);
  for(const target of ['C:\\x.exe','C:\\x.lnk','C:\\x.cmd','C:\\x.ps1','C:\\x.url','C:\\x.exe:note.pdf','C:\\..\\x.pdf','\\\\server\\x.pdf','C:\\NUL.pdf','x.pdf'])
    assert.equal(validTarget('file',target),false,target);
  assert.ok(validTarget('url','https://example.org/path?q=1'));
  assert.ok(validTarget('folder','D:\\'));
  assert.ok(validTarget('file','D:\\문서\\한 글.HWPX'));
});

test('move across groups, reorder and delete without dropping favorites',()=>{
  const a={id:'a',favorite:true}, b={id:'b'}, c={id:'c'};
  const original=[{id:'default',items:[a,b]},{id:'work',collapsed:true,items:[c]}];
  const moved=moveItem(original,'a','work','c');
  assert.deepEqual(moved[1].items,[a,c]);
  assert.equal(moved[1].collapsed,false);
  assert.deepEqual(original[0].items,[a,b]);
  const sorted=moveItem(moved,'a','work');
  assert.deepEqual(sorted[1].items,[c,a]);
  assert.deepEqual(removeGroup(sorted,'work')[0].items,[b,c,a]);
  assert.equal(removeGroup(original,'default'),original);
});

test('custom icons and colors allow one emoji and a complete hex value',()=>{
  for (const icon of ['folder','🚀','👩‍💻','👍🏽']) assert.ok(validIcon(icon));
  for (const icon of ['','🚀🚀','<svg>']) assert.equal(validIcon(icon),false);
  assert.ok(validColor('#11AbFF'));
  for (const color of ['red','#fff','#abcdef12','url(x)']) assert.equal(validColor(color),false);
});

test('favorite ordering is independent of groups, including legacy and re-starred cards',()=>{
  const a={id:'a',favorite:true}, b={id:'b',favorite:true}, c={id:'c',favorite:true};
  const groups=[{id:'default',items:[a,b]},{id:'work',items:[c]}];
  const favorites=list=>orderedFavorites(list.flatMap(g=>g.items));
  const ids=list=>favorites(list).map(i=>i.id);
  const old=favorites(groups);
  assert.deepEqual(old,[a,b,c]);
  assert.deepEqual(moveRelative(old,'a','c',true),[b,c,a]);
  for(const [from,to] of [['b','b'],['missing','b'],['a','missing'],['a','b']])
    assert.equal(moveRelative(old,from,to,false),old);
  const changed=applyFavoriteOrder(groups,moveRelative(old,'c','a',false));
  assert.deepEqual(ids(changed),['c','a','b']);
  assert.deepEqual(changed.map(g=>g.items.map(i=>i.id)),[['a','b'],['c']]);
  assert.deepEqual(ids(moveItem(changed,'a','work')),['c','a','b']);
  assert.deepEqual(ids(removeGroup(changed,'work')),['c','a','b']);
  const unstar=applyFavoriteOrder([{items:[{...a,favorite:false},b,c]}],favorites(changed));
  assert.deepEqual(ids(unstar),['c','b']);
  assert.deepEqual(ids(applyFavoriteOrder(groups,favorites(unstar))),['c','b','a']);
});

test('card and group drops match either side of the target after removing the source',()=>{
  const [a,b,c]=['a','b','c'].map(id=>({id}));
  const groups=[{id:'one',items:[a,b,c]},{id:'two',items:[]},{id:'three',items:[]}];
  assert.deepEqual(moveItem(groups,'a','one','b',true)[0].items,[b,a,c]);
  assert.deepEqual(moveItem(groups,'c','one','a',false)[0].items,[c,a,b]);
  assert.deepEqual(moveItem(groups,'two','one','a',true),groups);
  assert.deepEqual(moveItem(groups,'c','two')[1].items,[c]);
  assert.deepEqual(moveRelative(groups,'one','three',false),[groups[1],groups[0],groups[2]]);
  assert.deepEqual(moveRelative(groups,'three','one',true),[groups[0],groups[2],groups[1]]);
  assert.equal(moveRelative(groups,'one','one',true),groups);
});
