import test from 'node:test';
import assert from 'node:assert/strict';
import { BACKUP_KEYS, createBackup, parseBackup, replaceData } from '../../../../src/renderer/features/settings/backup.mjs';
import { THEMES, resolveTheme } from '../../../../src/renderer/features/settings/themes.mjs';
import { previousStorageKey, STORAGE_KEYS } from '../../../../src/renderer/shared/storageKeys.mjs';

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
}

test('backup restores user data and removes old data absent from the backup', () => {
  const source = storage({ 'moment.events.v1': JSON.stringify([{ id: '1', title: '할 일', date: null }]), 'moment.memo.v1': JSON.stringify('메모') });
  const backup = parseBackup(JSON.stringify(createBackup(source)));
  const target = storage({ 'moment.events.v1': '[]', 'moment.user.name': '기존 이름', 'moment.reminders.v1': '{}', other: 'untouched' });
  replaceData(target, backup);
  for (const key of BACKUP_KEYS) assert.equal(target.getItem(key), source.getItem(key));
  assert.equal(target.getItem('moment.reminders.v1'), null);
  assert.equal(target.getItem('other'), 'untouched');
});

test('rejects malformed, incomplete and incompatible backups before modifying storage', () => {
  const backup = createBackup(storage());
  assert.throws(() => parseBackup('{'));
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, version: 2 })));
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, data: {} })));
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, data: { ...backup.data, 'moment.events.v1': '[{}]' } })));
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, data: { ...backup.data, 'moment.categories.v1': '[]' } })));
});

test('restores previous values if writing the backup fails', () => {
  const target = storage({ 'moment.events.v1': '[]', 'moment.memo.v1': '"기존"' });
  const original = target.setItem;
  let fail = true;
  target.setItem = (key, value) => { if (key === 'moment.memo.v1' && fail) { fail = false; throw new Error('full'); } original(key, value); };
  const backup = createBackup(storage({ 'moment.events.v1': '[{"id":"1","title":"새 일정"}]', 'moment.memo.v1': '"새 메모"' }));
  assert.throws(() => replaceData(target, parseBackup(JSON.stringify(backup))));
  assert.equal(target.getItem('moment.events.v1'), '[]');
  assert.equal(target.getItem('moment.memo.v1'), '"기존"');
});

test('all selectable themes survive backup and keep their light or dark notification mode', () => {
  for (const [old,id] of [['seasonal','light'],['seasonal-dark','dark']]) {
    const data=parseBackup(JSON.stringify(createBackup(storage({'moment.theme.v1':old}))));
    assert.equal(data['moment.theme.v1'],id);
  }
  for (const theme of THEMES) {
    const source = storage({ 'moment.theme.v1': theme.id });
    const data = parseBackup(JSON.stringify(createBackup(source)));
    const restored = storage();
    replaceData(restored, data);
    assert.equal(restored.getItem('moment.theme.v1'), theme.id);
    assert.ok(['dark', 'light'].includes(resolveTheme(theme.id).mode));
  }
  assert.equal(resolveTheme('unknown').id, 'dark');
  const invalid = createBackup(storage({ 'moment.theme.v1': 'unknown' }));
  assert.throws(() => parseBackup(JSON.stringify(invalid)));
});

test('old backups without a widget setting remain importable', () => {
  const backup = createBackup(storage({ 'moment.events.v1': '[]' }));
  delete backup.data['moment.widget.v1'];
  delete backup.data['moment.widget.layout.v1'];
  const data = parseBackup(JSON.stringify(backup));
  assert.equal(data['moment.widget.v1'], null);
  assert.equal(data['moment.widget.layout.v1'], null);
  backup.data['moment.widget.v1'] = 'invalid';
  assert.throws(() => parseBackup(JSON.stringify(backup)));
});

test('calendar widget layout is saved and restored', () => {
  const source = storage({ 'moment.widget.layout.v1': 'calendar' });
  const restored = storage();
  replaceData(restored, parseBackup(JSON.stringify(createBackup(source))));
  assert.equal(restored.getItem('moment.widget.layout.v1'), 'calendar');
});

test('Notion page text is restored and backups from before pages are still accepted', () => {
  const key = 'moment.notion.pages.v1';
  const page = { id: 'page-1', title: '여행 계획', body: '기차표 예약\n숙소 확인' };
  const backup = createBackup(storage({ [key]: JSON.stringify([page]) }));
  const restored = storage();
  replaceData(restored, parseBackup(JSON.stringify(backup)));
  assert.deepEqual(JSON.parse(restored.getItem(key)), [page]);

  backup.data[key] = JSON.stringify([page, page]);
  assert.throws(() => parseBackup(JSON.stringify(backup)), /노트 페이지/);
  delete backup.data[key];
  assert.equal(parseBackup(JSON.stringify(backup))[key], null);
});

test('previously exported backup keys are translated before replacing current data', () => {
  const original = storage({ 'moment.events.v1': '[{"id":"1","title":"이전 일정"}]', 'moment.memo.v1': '"메모"', 'moment.widget.layout.v1': 'calendar' });
  const backup = createBackup(original);
  backup.data = Object.fromEntries(Object.entries(backup.data).map(([key, value]) => [previousStorageKey(key), value]));
  const restored = storage({ 'moment.events.v1': '[]', 'dayframe.reminders.v1': '{"old":1}', 'moment.reminders.v1': '{"new":1}' });
  replaceData(restored, parseBackup(JSON.stringify(backup)));
  assert.equal(restored.getItem('moment.events.v1'), original.getItem('moment.events.v1'));
  assert.equal(restored.getItem('moment.memo.v1'), original.getItem('moment.memo.v1'));
  assert.equal(restored.getItem('moment.widget.layout.v1'), 'calendar');
  assert.equal(restored.getItem('dayframe.reminders.v1'), null);
  assert.equal(restored.getItem('moment.reminders.v1'), null);
});

test('sound preference survives backup and older backups default to sound on',()=>{
  const key = STORAGE_KEYS.reminderSound;
  const backup=createBackup(storage({[key]:'false'}));
  assert.equal(parseBackup(JSON.stringify(backup))[key],'false');
  delete backup.data[key];
  assert.equal(parseBackup(JSON.stringify(backup))[key],null);
});

test('accent and volume survive backup, including mute, with strict validation and legacy defaults', () => {
  const color = 'moment.accent.v1', volume = 'moment.volume.v1';
  const backup = createBackup(storage({[color]:'#14b8a6', [volume]:'0'}));
  const parse = () => parseBackup(JSON.stringify(backup));
  const target = storage();
  replaceData(target,parse());
  assert.equal(target.getItem(color),'#14b8a6');
  assert.equal(target.getItem(volume),'0');
  for (const invalid of ['101','-1','0.5','', 'NaN']) {
    backup.data[volume]=invalid;
    assert.throws(parse);
  }
  backup.data[volume]='100';
  assert.equal(parse()[volume],'100');
  backup.data[color]='red';
  assert.throws(parse);
  delete backup.data[color];
  delete backup.data[volume];
  replaceData(target,parse());
  assert.equal(target.getItem(color),null);
  assert.equal(target.getItem(volume),null);
});

test('reminder position survives backup and old backups reset it to the profile default', () => {
  const key = STORAGE_KEYS.reminderPosition;
  const backup = createBackup(storage({ [key]: 'center' }));
  const restore = () => parseBackup(JSON.stringify(backup));
  for (const position of ['left', 'center', 'right']) {
    backup.data[key] = position;
    assert.equal(restore()[key], position);
  }
  backup.data[key] = 'bottom';
  assert.throws(restore);
  delete backup.data[key];
  const target = storage({ [key]: 'left' });
  replaceData(target, restore());
  assert.equal(target.getItem(key), null);
});

test('display language round trips and older backups without a language remain readable',()=>{
  const key=STORAGE_KEYS.language;
  const backup=createBackup(storage({[key]:'ja'}));
  assert.equal(parseBackup(JSON.stringify(backup))[key],'ja');
  delete backup.data[key];
  assert.equal(parseBackup(JSON.stringify(backup))[key],null);
  backup.data[key]='invalid';
  assert.throws(()=>parseBackup(JSON.stringify(backup)));
});

test('cross-language restores preserve recurring events, overrides and user text',()=>{
  const events=JSON.stringify([{id:'series',title:'저장 $& {} 日本語',priority:'높음',date:'2026-12-21',
    start:'09:00',end:'10:00',recurrence:{unit:'week',interval:1,weekdays:[1]},
    exceptions:{'2026-12-28':{done:true},'2027-01-04':{deleted:true}}}]);
  const key=STORAGE_KEYS.language;
  const target=storage({[key]:'ja'});
  for(const code of ['ko','en','ja',null]){
    const backup=createBackup(storage({[key]:code,[STORAGE_KEYS.events]:events}));
    if (!code) delete backup.data[key];
    replaceData(target,parseBackup(JSON.stringify(backup)));
    assert.equal(target.getItem(key),code);
    assert.deepEqual(JSON.parse(target.getItem(STORAGE_KEYS.events)),JSON.parse(events));
  }
});

test('invalid language values leave the current profile intact',()=>{
  const key=STORAGE_KEYS.language;
  const target=storage({[key]:'ja'});
  for(const invalid of ['EN','fr','',0,false,['en'],{code:'ko'}]){
    const backup=createBackup(storage({[key]:'en'}));
    backup.data[key]=invalid;
    assert.throws(()=>replaceData(target,parseBackup(JSON.stringify(backup))));
    assert.equal(target.getItem(key),'ja');
  }
});
