const { app, BrowserWindow, ipcMain } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { setTimeout: delay } = require('node:timers/promises');
const { registerRecords } = require('../../src/electron/records.cjs');
const { STORAGE_KEYS } = require('../../src/renderer/shared/storageKeys.mjs');

const [profile, outDir, scenario] = process.argv.slice(2);
app.setPath('userData', profile);
app.setPath('sessionData', profile);
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor', '1');

const pages = [
  { id: 'parent', title: '프로젝트', favorite: true, blocks: [
    { id: 'link', type: 'workspacePage', props: { targetId: 'child', label: '회의록' }, children: [] },
  ] },
  { id: 'child', parentId: 'parent', title: '회의록', body: '본문' },
  { id: 'board', title: '보드', blocks: [], database: {
    view: 'board', properties: [{ id: 'status', type: 'status', name: '상태' }],
  } },
  { id: 'entry', parentId: 'board', title: '시안', blocks: [], values: { status: '완료' } },
];

let wc;
const run = (fn, ...args) => wc.executeJavaScript('(' + fn.toString() + ')(...' + JSON.stringify(args) + ')');

async function waitFor(fn, ...args) {
  const deadline = Date.now() + 10000;
  do {
    if (await run(fn, ...args)) return;
    await delay(40);
  } while (Date.now() < deadline);
  throw new Error('Timed out: ' + fn + ' ' + JSON.stringify(args) + '\n' +
    await run(() => document.body.innerText.slice(-500)));
}

async function click(selector) {
  await waitFor(s => document.querySelector(s)?.checkVisibility() && !document.querySelector(s).disabled, selector);
  await run(s => document.querySelector(s).click(), selector);
}

async function fill(selector, value) {
  await run((s, text) => {
    const input = document.querySelector(s);
    input.focus();
    input.select();
    document.execCommand('insertText', false, text);
  }, selector, value);
  await waitFor((s, text) => document.querySelector(s).value === text, selector, value);
}

async function openNotes() {
  await waitFor(() => [...document.querySelectorAll('.rail-main button')].some(b => b.textContent.includes('노트')));
  await run(() => [...document.querySelectorAll('.rail-main button')].find(b => b.textContent.includes('노트')).click());
  await waitFor(() => document.querySelector('.bn-editor')?.checkVisibility());
}

async function emoji() {
  assert.equal(await run(() => document.documentElement.dataset.theme), scenario);
  const icon = '.note-title-row button';
  await click(icon);
  await waitFor(() => document.querySelector('.note-icon-picker')?.open);
  await run(() => [...document.querySelectorAll('.note-emoji-list button')].find(b => b.textContent === '💡').click());
  await waitFor(() => ['.note-title-row', '[aria-label="즐겨찾기"]', '[data-page-id="parent"]']
    .every(s => document.querySelector(s + ' .note-emoji')?.textContent === '💡'));
  await click('[data-page-id="child"] .note-icon-button');
  await waitFor(() => document.querySelector('.note-icon-picker')?.open);
  await fill('.note-icon-picker input', '👩🏽‍💻');
  await click('.note-icon-picker form button');
  await waitFor(() => document.querySelector('.notion-document-link-open .note-emoji')?.textContent === '👩🏽‍💻');
  assert.equal(await run(() => document.querySelector('.notion-title-input').value), '프로젝트');

  await wc.loadFile(path.join(outDir, 'index.html'));
  await openNotes();
  await waitFor(() => document.querySelector('[data-page-id="child"] .note-emoji')?.textContent === '👩🏽‍💻');
  await click(icon);
  await waitFor(() => document.querySelector('.note-icon-picker')?.open);
  assert.ok(await run(() => {
    const rect = document.querySelector('.note-icon-picker').getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight && rect.width <= innerWidth;
  }));
  await run(() => {
    const selected = document.querySelector('.note-emoji-list [aria-pressed=true]');
    selected.focus();
    selected.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  });
  await waitFor(() => document.activeElement.textContent === '🎯');
  await fill('.note-icon-picker input', 'ab');
  await waitFor(() => document.querySelector('.note-icon-picker input').getAttribute('aria-invalid') === 'true' &&
    document.querySelector('.note-icon-picker form button').disabled);
  await click('.note-icon-picker header button');
  const search = '.notion-sidebar input[type=search]';
  await fill(search, '프로젝트');
  await waitFor(() => document.querySelector('[aria-label="페이지 검색 결과"] .note-emoji')?.textContent === '💡');
  await click('.notion-sidebar .note-icon-button');
  await click('.note-icon-picker footer button');
  await waitFor(() => !!document.querySelector('.note-title-row svg') && !document.querySelector('.note-title-row .note-emoji'));
  await fill(search, '');
  await waitFor(() => !!document.querySelector('.notion-ordered-pages'));
  await run(() => document.querySelector('[data-page-id="parent"] .notion-page-link')
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true })));
  await waitFor(() => document.querySelector('.notion-ordered-pages li').dataset.pageId === 'board');
}

async function commands() {
  for (const parts of [['.', '/', '데이터베이스'], ['./데이터베이스'], ['/데이터베이스'], ['/db']]) {
    await click('.notion-create');
    await waitFor(() => document.querySelector('.notion-title-input')?.value === '' &&
      document.querySelector('.bn-editor')?.innerText.trim() === '');
    await run(() => document.querySelector('.bn-editor').focus());
    for (const part of parts) {
      await wc.insertText(part);
      if (part === '/') await waitFor(() => document.body.innerText.includes('하위 데이터베이스를 만들고'));
    }
    await waitFor(text => document.querySelector('.bn-editor').innerText.includes(text), parts.join(''));
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
    await waitFor(() => !!document.querySelector('.notion-database'));
    await click('.notion-breadcrumb button');
    await waitFor(() => document.querySelector('.notion-document-link-open')?.textContent.includes('새 데이터베이스'));
    assert.equal(await run(() => /[./]/.test(document.querySelector('.bn-editor').innerText)), false);
    await click('.notion-document-link-open');
    await waitFor(() => !!document.querySelector('.notion-database'));
  }
}

async function properties() {
  await click('[data-page-id="board"] .notion-page-link');
  await click('.property-trigger');
  await fill('.property-manager input', '담당자');
  await click('.property-manager button[type=submit]');
  const column = '.property-list [aria-label="상태 속성 삭제"]';
  await waitFor(() => !!document.querySelector('[aria-label="담당자 속성 삭제"]'));
  // Stub only the native confirmation, exercising both decisions without blocking CI.
  await run(() => {
    window.confirm = message => { window.warning = message; return false; };
  });
  await click(column);
  assert.match(await run(() => window.warning), /1개/);
  assert.ok(await run(s => !!document.querySelector(s), column));
  await run(() => { window.confirm = () => true; });
  await click(column);
  await waitFor(s => !document.querySelector(s), column);
  await click('.property-manager header button');
  await click('.notion-history button');
  await waitFor(s => !!document.querySelector(s), column);
  await waitFor(() => [...document.querySelectorAll('.notion-board-column')]
    .some(group => group.getAttribute('aria-label') === '완료' && group.textContent.includes('시안')));
}

app.whenReady().then(async () => {
  const narrow = scenario === 'light';
  const win = new BrowserWindow({
    show: false, frame: false, width: narrow ? 740 : 1320, height: narrow ? 560 : 860,
    webPreferences: {
      preload: path.resolve(__dirname, '../../src/electron/preload.cjs'),
      offscreen: true, backgroundThrottling: false, sandbox: true, contextIsolation: true,
    },
  });
  wc = win.webContents;
  registerRecords({ app, ipcMain, isMainFrame: e => e.sender === wc && e.senderFrame === wc.mainFrame });
  const blank = path.join(profile, 'seed.html');
  fs.writeFileSync(blank, '<!doctype html>');
  await win.loadFile(blank);
  await run((keys, seed, theme) => {
    localStorage.setItem(keys.notionPages, JSON.stringify(seed));
    localStorage.setItem(keys.theme, theme);
  }, STORAGE_KEYS, pages, narrow ? 'light' : 'dark');
  await wc.loadFile(path.join(outDir, 'index.html'));
  await openNotes();
  await ({ dark: emoji, light: emoji, commands, properties })[scenario]();
  console.log('PASS ' + scenario);
  app.quit();
}).catch(error => {
  console.error(error);
  app.exit(1);
});
