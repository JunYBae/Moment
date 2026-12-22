import test from 'node:test';
import assert from 'node:assert/strict';
import {THEMES,resolveTheme,isTheme} from '../../../../src/renderer/features/settings/themes.mjs';

test('only fixed palettes can be selected',()=>{
  assert.deepEqual(THEMES.map(t=>t.id),['dark','light','ocean','forest','sand']);
  for(const id of ['seasonal','seasonal-dark','season-spring']) assert.equal(isTheme(id),false);
});

test('legacy settings preserve brightness',()=>{
  assert.equal(resolveTheme('seasonal').id,'light');
  assert.equal(resolveTheme('seasonal-dark').id,'dark');
});
