const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { startUpdates } = require('./updates.cjs');

test('automatic updates require signed builds and signature verification', () => {
  const { build, momentUpdates } = require('../../package.json');
  if (build.win.sign === false || build.win.verifyUpdateCodeSignature === false) {
    assert.notEqual(momentUpdates, true);
  }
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
