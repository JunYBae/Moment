import test from 'node:test';
import assert from 'node:assert/strict';
import { accentColors } from '../../../../src/renderer/features/settings/preferences.mjs';

test('custom fills keep their color and use contrasting ink in both modes', () => {
  for (const mode of ['light', 'dark']) {
    for (const [fill, ink] of [['#ffffff', '#000000'], ['#000000', '#ffffff']]) {
      const colors = accentColors(fill, mode);
      assert.equal(colors.fill, fill);
      assert.equal(colors.ink, ink);
    }
  }
});

test('accent text adapts to the background and invalid overrides are ignored', () => {
  assert.notEqual(accentColors('#ffffff', 'light').text, '#ffffff');
  assert.notEqual(accentColors('#000000', 'dark').text, '#000000');
  assert.equal(accentColors('#00', 'dark'), null);
  assert.equal(accentColors(null, 'light'), null);
});
