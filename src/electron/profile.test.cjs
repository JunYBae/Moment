const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { runtimeProfile } = require('./profile.cjs');

test('packaged app retains production data even when passed --dev', () => {
  const prod = runtimeProfile('root', true, ['--dev']);
  assert.equal(prod.directory, path.join('root', 'moment'));
  assert.equal(prod.useServer, false);
  assert.equal(prod.shortcut, 'Control+Alt+M');
});

test('both development launches share only the dev profile', () => {
  const prod = runtimeProfile('root', true, []);
  const dev = runtimeProfile('root', false, ['--dev']);
  const preview = runtimeProfile('root', false, []);
  assert.deepEqual(preview, { ...dev, useServer: false });
  assert.equal(dev.useServer, true);
  assert.equal(dev.name, 'Moment Dev');
  for (const key of ['directory', 'appId', 'name', 'shortcut', 'widgetShortcut']) assert.notEqual(prod[key], dev[key]);
});
