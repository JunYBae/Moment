const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { startUpdates } = require('../../src/electron/updates.cjs');

const { checkRelease } = require('../../scripts/release-check.cjs');
const manifest = require('../../package.json');
const lock = require('../../package-lock.json');

test('Windows packaging loads the builder and its plist default import', async () => {
  await import('app-builder-lib');
  const { default: plist } = await import('plist');
  const sample = { title: 'Moment', values: [1, 2] };
  assert.deepEqual(plist.parse(plist.build(sample)), sample);
});

test('manual release rejects update flags, feeds and verification opt-outs', () => {
  checkRelease(manifest, lock);
  assert.throws(() => checkRelease({ ...manifest, momentUpdates: true }, lock));
  for (const change of [{ publish: ['github'] }, { win: { sign: false, verifyUpdateCodeSignature: false } }]) {
    assert.throws(() => checkRelease({ ...manifest, build: { ...manifest.build, ...change } }, lock));
  }
});

test('release rejects version mismatches and pre-release tags', () => {
  assert.throws(() => checkRelease(manifest, { ...lock, version: '0.0.0' }));
  assert.throws(() => checkRelease(manifest, lock, 'v1.1.0-beta'));
});

for (const response of [0, 1]) {
  test('download updates and respect restart choice ' + response, async t => {
    const calls = [];
    const updater = Object.assign(new EventEmitter(), {
      checkForUpdates: async () => ({ isUpdateAvailable: true, updateInfo: { version: '1.5.1' } }),
      downloadUpdate: async () => calls.push('download'),
      quitAndInstall: () => calls.push('install'),
    });
    const dialog = { showMessageBox: async () => ({ response }) };
    t.after(startUpdates(updater, dialog, () => calls.push('quit')));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(updater.autoInstallOnAppQuit, false);
    assert.deepEqual(calls, response === 0 ? ['download', 'quit', 'install'] : ['download']);
  });
}
