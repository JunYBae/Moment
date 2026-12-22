const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function checkRelease(pkg, lock, tag) {
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.version, lock.version);
  assert.equal(pkg.version, lock.packages[''].version);
  if (tag !== undefined) assert.equal(tag, 'v' + pkg.version);
  assert.equal(pkg.momentUpdates ?? false, false, 'Updates must stay disabled');
  assert.equal(pkg.build.publish, null, 'Manual releases must not publish an update feed');
  assert.equal(pkg.build.win.sign, false, 'Review release policy before enabling signing');
  assert.notEqual(pkg.build.win.verifyUpdateCodeSignature, false);
  assert.ok(!pkg.dependencies['electron-updater']);
}

function writeNotices(lock) {
  const sections = [];
  for (const [dir, entry] of Object.entries(lock.packages)) {
    // npm records the dev flag on the target of a local package link.
    if (!dir || entry.dev || (entry.link && lock.packages[entry.resolved]?.dev)) continue;
    if (entry.optional && !fs.existsSync(dir)) continue;
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    assert.equal(pkg.version, entry.version, 'Run npm ci before packaging ' + dir);
    const files = fs.readdirSync(dir, { withFileTypes: true })
      .filter(file => file.isFile() && /^(licen[cs]e|copying|notice)/i.test(file.name))
      .map(file => file.name).sort();
    assert.ok(files.length, 'Missing license for ' + dir);
    sections.push(pkg.name + '@' + pkg.version + ' (' + entry.license + ')\n' + entry.resolved,
      ...files.map(file => fs.readFileSync(path.join(dir, file), 'utf8').trim()));
  }
  fs.mkdirSync('release', { recursive: true });
  fs.writeFileSync('release/notices.txt', sections.join('\n\n') + '\n');
}

if (require.main === module) {
  const lock = require('../package-lock.json');
  checkRelease(require('../package.json'), lock, process.argv[2]);
  writeNotices(lock);
}

module.exports = { checkRelease };
