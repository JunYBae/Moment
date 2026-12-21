const { classify, compileRules, sourceOf } = require('../renderer/features/categories/rules.mjs');
const { STORAGE_KEYS: keys } = require('../renderer/shared/storageKeys.mjs');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

async function readCalendar() {
  const script = readFileSync(path.join(__dirname, 'outlook.ps1'), 'utf8');
  const exe = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe');
  const { stdout } = await promisify(execFile)(exe, [
    '-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', Buffer.from(script,'utf16le').toString('base64'),
  ], { windowsHide:true, timeout:120000, maxBuffer:64*1024*1024 });
  const snapshot = JSON.parse(stdout.replace(/^\uFEFF/, ''));
  if (!dateOK(snapshot.windowStart)) throw Error('Missing calendar window');
  return snapshot;
}

const dateOK = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const timeOK = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
function schedule({ title, location, date, endDate, start, end, allDay }) {
  if (!dateOK(date) || !dateOK(endDate) || endDate < date || typeof title !== 'string') throw Error('Invalid appointment');
  const base = { location:location || '', title:title || '(제목 없음)', date, allDay };
  if (allDay) return { ...base, endDate, start:null, end:null };
  if (!timeOK(start) || !timeOK(end)) throw Error('Invalid time');
  if (date === endDate && start > end) throw Error('Invalid range');
  return { ...base, start, end, endDate:date === endDate ? null : endDate };
}

// Outlook OlMeetingStatus: olMeetingCanceled / olMeetingReceivedAndCanceled.
const canceled = item => item.meetingStatus === 5 || item.meetingStatus === 7;

function convert(item) {
  const event = schedule(item);
  const p = item.pattern;
  if (!p) return event;
  const unit = {0:'day',1:'week',2:'month',3:'month',5:'year',6:'year'}[p.type];
  if (!unit || !Number.isInteger(p.interval) || p.interval < 1 || (p.until && !dateOK(p.until))) throw Error('Invalid recurrence');
  if ([1,3,6].includes(p.type) && (!Number.isInteger(p.mask) || p.mask < 1 || p.mask > 127)) throw Error('Invalid days');
  if ([3,6].includes(p.type) && ![1,2,3,4,5].includes(p.instance)) throw Error('Invalid instance');
  const rule = { unit, interval:p.interval, until:p.until };
  if (p.mask) rule.weekdays = [0,1,2,3,4,5,6].filter(day => p.mask & (1 << day));
  if (p.instance) rule.instance = p.instance;
  if (p.day) rule.day = p.day;
  event.recurrence = rule;
  event.exceptions = {};
  for (const [date, patch] of Object.entries(item.exceptions || {})) {
    if (!dateOK(date)) throw Error('Invalid exception');
    event.exceptions[date] = patch.deleted || canceled(patch) ? { deleted:true } : schedule(patch);
  }
  return event;
}

const json = value => value == null ? null : JSON.stringify(value);
function syncCalendar(db, {store, folder, name='', account='', entries, windowStart}) {
  if (!store || !folder || !Array.isArray(entries)) throw Error('Invalid calendar');
  entries = entries.filter(item => !canceled(item));
  const current = db.prepare('SELECT * FROM outlook_calendars').get();
  if (current && (current.store_id !== store || current.folder_id !== folder)) throw Error('Calendar changed');
  // Distinguish consecutive snapshots even if the wall clock has not advanced.
  const now = Math.max(Date.now(), (current?.last_sync_at ?? 0) + 1);
  const {id} = db.prepare(`INSERT INTO outlook_calendars(store_id,folder_id,name,account,last_sync_at)
    VALUES(?,?,?,?,?) ON CONFLICT(store_id,folder_id) DO UPDATE SET
    name=excluded.name,account=excluded.account,last_sync_at=excluded.last_sync_at RETURNING id`)
    .get(store,folder,name,account,now);
  const enabled=db.prepare('SELECT value FROM settings WHERE key=?').get(keys.rulesEnabled)?.value==='true';
  const compiled=enabled ? compileRules(db.prepare('SELECT * FROM category_rules WHERE enabled=1 ORDER BY position,id').all().map(r=>({
    id:r.id,categoryId:r.category_id,enabled:true,targets:JSON.parse(r.targets_json),field:r.field,
    operator:r.operator,matchMode:r.match_mode,keywords:JSON.parse(r.keywords_json),
    excludeKeywords:JSON.parse(r.exclude_keywords_json),caseSensitive:!!r.case_sensitive,
  }))) : [];
  const prior=db.prepare(`SELECT e.id,e.entry_id,e.global_id,e.title,e.location,s.note,
    s.category_source AS categorySource,s.category_id AS color FROM outlook_events e
    LEFT JOIN outlook_settings s ON s.event_id=e.id WHERE e.calendar_id=?`).all(id);
  const assignments=[];
  const byEntry = new Map(prior.map(r=>[r.entry_id,r]));
  const byGlobal = new Map();
  const incoming = new Set();
  const duplicates = new Set();
  const globals = new Set();
  for (const item of entries) {
    if (!item.entryId || incoming.has(item.entryId)) throw Error('Invalid entry');
    incoming.add(item.entryId);
    if (globals.has(item.globalId)) duplicates.add(item.globalId);
    globals.add(item.globalId);
  }
  for (const row of prior) {
    if (byGlobal.has(row.global_id)) duplicates.add(row.global_id);
    byGlobal.set(row.global_id,row);
  }
  const put = db.prepare(`INSERT INTO outlook_events(id,calendar_id,entry_id,global_id,title,location,
    event_date,end_date,all_day,start_time,end_time,recurrence_json,exceptions_json,source_recurrence_json,modified_at,synced_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
    entry_id=excluded.entry_id,global_id=excluded.global_id,title=excluded.title,location=excluded.location,
    event_date=excluded.event_date,end_date=excluded.end_date,all_day=excluded.all_day,
    start_time=excluded.start_time,end_time=excluded.end_time,recurrence_json=excluded.recurrence_json,
    exceptions_json=excluded.exceptions_json,source_recurrence_json=excluded.source_recurrence_json,
    modified_at=excluded.modified_at,synced_at=excluded.synced_at`);
  for (const item of entries) {
    const event = convert(item);
    let row = byEntry.get(item.entryId);
    if (!row && item.globalId && !duplicates.has(item.globalId)) {
      const candidate = byGlobal.get(item.globalId);
      if (candidate && !incoming.has(candidate.entry_id)) row = candidate;
    }
    const key = row?.id || 'outlook-' + randomUUID();
    if (compiled.length) {
      const base={...row,outlook:true};
      const result=classify({...base,title:event.title,location:event.location},compiled,row && base);
      if (result.categoryRuleId) assignments.push({id:key,color:result.color,categoryRuleId:result.categoryRuleId});
    }
    put.run(key,id,item.entryId,item.globalId || null,event.title,event.location,event.date,event.endDate || event.date,
      Number(event.allDay),event.start,event.end,json(event.recurrence),json(event.exceptions),json(item.pattern),item.modified || null,now);
  }
  if (assignments.length) applyCategories(db,assignments);
  // A missing item may have moved beyond the window. Retain its identity and
  // local edits for later matches, but only display the latest snapshot.
  db.prepare(`DELETE FROM outlook_events WHERE calendar_id=? AND synced_at<>?
    AND (?=0 OR (NOT EXISTS (SELECT 1 FROM outlook_settings WHERE event_id=outlook_events.id)
             AND NOT EXISTS (SELECT 1 FROM outlook_occurrences WHERE event_id=outlook_events.id)))`)
    .run(id,now,Number(!!windowStart));
}

function applyCategories(db, assignments) {
  const set=db.prepare(`INSERT INTO outlook_settings(event_id,category_id,category_source,category_rule_id)
    SELECT ?,category_id,'auto',id FROM category_rules WHERE id=? AND category_id=? AND enabled=1
    ON CONFLICT(event_id) DO UPDATE SET category_id=excluded.category_id,
      category_source='auto',category_rule_id=excluded.category_rule_id
    WHERE outlook_settings.category_source<>'manual'`);
  for(const item of assignments){
    if(!set.run(item.id,item.categoryRuleId,item.color).changes) throw Error('Classification changed');
  }
}

function loadOutlook(db) {
  const calendar = db.prepare('SELECT name, account, last_sync_at, sync_interval FROM outlook_calendars').get();
  if (!calendar) return { connected:false, events:[] };
  const rows = db.prepare(`SELECT e.*,s.category_id,s.category_source,s.category_rule_id,s.page_id,s.note,s.link,s.due,s.priority,s.lead,s.done
    FROM outlook_events e JOIN outlook_calendars c ON c.id=e.calendar_id
    LEFT JOIN outlook_settings s ON e.id=s.event_id
    WHERE c.last_sync_at=0 OR e.synced_at=c.last_sync_at`).all();
  const events = rows.map(r => ({
    id:r.id, outlook:true, title:r.title, location:r.location, date:r.event_date, allDay:!!r.all_day,
    endDate:r.all_day || r.end_date!==r.event_date ? r.end_date : null, start:r.start_time, end:r.end_time,
    recurrence:JSON.parse(r.recurrence_json), exceptions:JSON.parse(r.exceptions_json) || {},
    color:r.category_id || 'violet', categorySource:r.category_source||'default', categoryRuleId:r.category_rule_id, pageId:r.page_id, note:r.note, link:r.link,
    priority:r.priority, due:r.due, lead:r.lead ?? -1, done:!!r.done && !r.recurrence_json
  }));
  const index = new Map(events.map(e=>[e.id,e]));
  const completed = db.prepare(`SELECT o.event_id,o.original_date FROM outlook_occurrences o
    JOIN outlook_events e ON e.id=o.event_id JOIN outlook_calendars c ON c.id=e.calendar_id
    WHERE c.last_sync_at=0 OR e.synced_at=c.last_sync_at`).all();
  for (const {event_id,original_date} of completed) {
    const event = index.get(event_id);
    if (event?.recurrence) event.exceptions[original_date] = {...event.exceptions[original_date],done:true};
  }
  return { connected:true, ...calendar, events };
}

function editOutlook(db, event, legacy=false) {
  const id = event.seriesId || event.id;
  const row = db.prepare('SELECT recurrence_json FROM outlook_events WHERE id=?').get(id);
  if (!row) throw Error('Unknown appointment');
  const { note, link, priority, due, lead, color, pageId, occurrenceDate, done } = event;
  if (![note,link,priority,color,pageId].every(v=>v==null || typeof v==='string') ||
      (due && !dateOK(due)) || (lead!=null && (!Number.isInteger(lead) || lead < -1 || lead > 1440))) throw Error('Invalid details');
  if (row.recurrence_json && occurrenceDate) {
    if (!dateOK(occurrenceDate)) throw Error('Invalid occurrence');
    if (done) db.prepare('INSERT OR IGNORE INTO outlook_occurrences VALUES(?,?,?)').run(id,occurrenceDate,Date.now());
    else db.prepare('DELETE FROM outlook_occurrences WHERE event_id=? AND original_date=?').run(id,occurrenceDate);
  }
  db.prepare(`INSERT INTO outlook_settings(event_id,category_id,page_id,note,link,priority,due,lead,done)
    VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(event_id) DO UPDATE SET category_id=excluded.category_id,
    page_id=excluded.page_id,note=excluded.note,link=excluded.link,priority=excluded.priority,
    due=excluded.due,lead=excluded.lead,done=excluded.done`).run(id,
      color || null,pageId || null,note ?? null,link ?? null,
      priority || null,due || null,lead ?? -1,Number(!row.recurrence_json && !!done));
  if (!legacy) {
    const source=event.categorySource==='default' && color && color!=='violet' ? 'manual' : sourceOf(event);
    db.prepare('UPDATE outlook_settings SET category_source=?,category_rule_id=? WHERE event_id=?')
      .run(source,source==='auto'?event.categoryRuleId??null:null,id);
  }
}

function localReminders(state) {
  const local = r => r && !r.eventId?.startsWith?.('outlook-') && !r.key?.startsWith?.('["outlook-');
  return {
    seen:Object.fromEntries(Object.entries(state?.seen || {}).filter(([key])=>local({key}))),
    active:Array.isArray(state?.active) ? state.active.filter(local) : [],
    snoozed:Array.isArray(state?.snoozed) ? state.snoozed.filter(s=>local(s?.reminder)) : []
  };
}

module.exports = { applyCategories, readCalendar, syncCalendar, loadOutlook, editOutlook, localReminders };
