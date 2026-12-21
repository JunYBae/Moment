const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { runtimeProfile, loginStartup } = require('../../src/electron/profile.cjs');

test('packaged app retains production data even when passed --dev', () => {
  const prod = runtimeProfile('root', true, ['--dev']);
  const manifest = require('../../package.json');
  assert.equal(prod.name, 'Moment');
  assert.equal(manifest.productName, prod.name);
  assert.equal(manifest.build.productName, prod.name);
  assert.equal(manifest.build.appId, prod.appId);
  // widget-data imports date.mjs, which needs the language bridge in app.asar.
  assert.ok(manifest.build.fileOptions.files.includes('src/renderer/shared/i18n.mjs'));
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

test('startup is opt-in, tracks Windows state and uses a stable name and current executable',()=>{
  const profile = runtimeProfile('root',true,[]);
  let state = {openAtLogin:false,executableWillLaunchAtLogin:false,launchItems:[]};
  const writes = [];
  const startup = loginStartup({
    getLoginItemSettings(options) {
      assert.deepEqual(options,{path:process.execPath,args:[]});
      return state;
    },
    setLoginItemSettings(options) {
      writes.push(options);
      state = {openAtLogin:options.openAtLogin,executableWillLaunchAtLogin:options.enabled,launchItems:[]};
    },
  },profile,'win32');
  assert.equal(startup.read(),false);
  assert.throws(()=>startup.write('true'),TypeError);
  assert.deepEqual(writes,[]);
  assert.equal(startup.write(true),true);
  state.launchItems = [{name:profile.appId,enabled:false}];
  assert.equal(startup.read(),false);
  assert.equal(startup.write(false),false);
  assert.deepEqual(writes,[true,false].map(enabled=>({
    name:profile.appId,path:process.execPath,args:[],openAtLogin:enabled,enabled,
  })));
});

test('startup never registers development or non-Windows builds',()=>{
  for (const [packaged,platform] of [[false,'win32'],[true,'linux']]) {
    const startup = loginStartup({},runtimeProfile('root',packaged,[]),platform);
    assert.equal(startup.read(),null);
    assert.equal(startup.write(true),null);
  }
});
