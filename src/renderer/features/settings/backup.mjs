import {validGroups} from '../shortcuts/shortcuts.mjs';
import { normalizeRule, validRules } from '../categories/rules.mjs';
import { t } from '../../shared/i18n.mjs';
import { isReminderPosition, isVolume, isAccent } from './preferences.mjs';
import { isTheme, migrateTheme } from './themes.mjs';
import { previousStorageKey, STORAGE_KEYS } from '../../shared/storageKeys.mjs';
import { isNotionPages } from '../notion/notionPages.mjs';

export const BACKUP_KEYS = [STORAGE_KEYS.shortcuts, STORAGE_KEYS.events, STORAGE_KEYS.categories, STORAGE_KEYS.rules, STORAGE_KEYS.rulesEnabled, STORAGE_KEYS.memo, STORAGE_KEYS.userName, STORAGE_KEYS.theme, STORAGE_KEYS.language, STORAGE_KEYS.accent, STORAGE_KEYS.volume, STORAGE_KEYS.reminderPosition, STORAGE_KEYS.reminderSound, STORAGE_KEYS.snoozeMinutes, STORAGE_KEYS.widget, STORAGE_KEYS.widgetLayout, STORAGE_KEYS.notionPages, STORAGE_KEYS.reminders];
const REMINDER_KEYS = [previousStorageKey(STORAGE_KEYS.reminders)];
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const dateOK = d => typeof d === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
const timeOK = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
function validItem(e) {
  return typeof e.title === 'string' && (!e.due || dateOK(e.due)) &&
    [e.note,e.link,e.pageId].every(optionalString) &&
    (e.lead == null || Number.isInteger(e.lead) && e.lead >= -1 && e.lead <= 1440) &&
    (e.date == null || dateOK(e.date) && (e.allDay
      ? !e.endDate || dateOK(e.endDate) && e.endDate >= e.date
      : timeOK(e.start) && timeOK(e.end) && e.start < e.end));
}
export function validEvents(events) {
  return Array.isArray(events) && events.every(e => object(e) && typeof e.id === 'string' && e.id && validItem(e)
    && (!e.recurrence || object(e.recurrence) && ['day','week','month','year'].includes(e.recurrence.unit)
      && (!e.recurrence.until || dateOK(e.recurrence.until))
      && (e.recurrence.weekdays == null || Array.isArray(e.recurrence.weekdays) && e.recurrence.weekdays.every(n=>Number.isInteger(n)&&n>=0&&n<=6)))
    && (e.exceptions == null || object(e.exceptions) && Object.entries(e.exceptions).every(([date,patch]) =>
      dateOK(date) && object(patch) && (patch.deleted || validItem({...e,date,endDate:null,...patch})))))
    && new Set(events.map(e=>e.id)).size === events.length;
}
const optionalString = (value) => value == null || typeof value === 'string';

export function createBackup(storage) {
  return { format: 'moment-backup', version: 1, exportedAt: new Date().toISOString(), data: Object.fromEntries(BACKUP_KEYS.map((key) => [key, storage.getItem(key)])) };
}

export function parseBackup(text) {
  const backup = JSON.parse(text);
  if (!object(backup) || backup.format !== 'moment-backup' || backup.version !== 1 || !object(backup.data)) throw new Error(t("Moment 백업 파일이 아닙니다."));
  const data = {};
  for (const key of BACKUP_KEYS) {
    const previousKey = previousStorageKey(key);
    if (Object.hasOwn(backup.data, key)) data[key] = backup.data[key];
    else if (Object.hasOwn(backup.data, previousKey)) data[key] = backup.data[previousKey];
    else if (key === STORAGE_KEYS.shortcuts || key === STORAGE_KEYS.rules || key === STORAGE_KEYS.rulesEnabled || key === STORAGE_KEYS.language || key === STORAGE_KEYS.reminderPosition || key === STORAGE_KEYS.volume || key === STORAGE_KEYS.accent || key === STORAGE_KEYS.reminderSound || key === STORAGE_KEYS.reminders || key === STORAGE_KEYS.widget || key === STORAGE_KEYS.widgetLayout || key === STORAGE_KEYS.notionPages) data[key] = null;
  }
  if (!BACKUP_KEYS.every((key) => Object.hasOwn(data, key) && (data[key] === null || typeof data[key] === 'string'))) throw new Error(t("백업 데이터가 올바르지 않습니다."));
  if (data[STORAGE_KEYS.shortcuts]!==null && !validGroups(JSON.parse(data[STORAGE_KEYS.shortcuts]))) throw new Error(t("백업 데이터가 올바르지 않습니다."));
  const events = data[STORAGE_KEYS.events] === null ? [] : JSON.parse(data[STORAGE_KEYS.events]);
  const categories = JSON.parse(data[STORAGE_KEYS.categories]);
  const memo = data[STORAGE_KEYS.memo] === null ? '' : JSON.parse(data[STORAGE_KEYS.memo]);
  const pages = data[STORAGE_KEYS.notionPages];
  const theme = migrateTheme(data[STORAGE_KEYS.theme]);
  data[STORAGE_KEYS.theme] = theme;
  const snooze = data[STORAGE_KEYS.snoozeMinutes];
  const widget = data[STORAGE_KEYS.widget];
  const layout = data[STORAGE_KEYS.widgetLayout];
  if (!validEvents(events)) throw new Error(t("일정 데이터가 올바르지 않습니다."));
  if (categories !== null && (!Array.isArray(categories) || !categories.some((item) => item?.id === 'violet') || !categories.every((item) => object(item) && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.color === 'string' && (item.hidden === undefined || typeof item.hidden === 'boolean')))) throw new Error(t("카테고리 데이터가 올바르지 않습니다."));
  const storedRules=JSON.parse(data[STORAGE_KEYS.rules]??'[]');
  const rules=Array.isArray(storedRules) ? storedRules.map(normalizeRule) : storedRules;
  if (!validRules(rules,categories??[]) || ![null,'true','false'].includes(data[STORAGE_KEYS.rulesEnabled]))
    throw new Error(t("자동 분류 설정이 올바르지 않습니다."));
  if (rules.some((rule,i)=>rule!==storedRules[i])) data[STORAGE_KEYS.rules]=JSON.stringify(rules);
  const ids=new Set(rules.map(r=>r.id));
  for (const event of events) {
    for(const e of [event,...Object.values(event.exceptions??{})]){
      if ((e.categorySource!=null && !['manual','default','auto'].includes(e.categorySource)) ||
          (e.categoryRuleId!=null && (e.categorySource!=='auto'||!ids.has(e.categoryRuleId))))
        throw new Error(t("자동 분류 설정이 올바르지 않습니다."));
    }
  }
  if (typeof memo !== 'string'
    || (data[STORAGE_KEYS.language] !== null && !['ko','en','ja'].includes(data[STORAGE_KEYS.language]))
    || (theme !== null && !isTheme(theme))
    || (snooze !== null && (!Number.isInteger(Number(snooze)) || Number(snooze) < 1 || Number(snooze) > 60))
    || (data[STORAGE_KEYS.volume] !== null && !isVolume(data[STORAGE_KEYS.volume]))
    || (data[STORAGE_KEYS.accent] !== null && !isAccent(data[STORAGE_KEYS.accent]))
    || (data[STORAGE_KEYS.reminderPosition] !== null && !isReminderPosition(data[STORAGE_KEYS.reminderPosition]))
    || (data[STORAGE_KEYS.reminderSound] !== null && !['true','false'].includes(data[STORAGE_KEYS.reminderSound]))
    || (widget !== null && !['true', 'false'].includes(widget))
    || (layout !== null && !['list', 'calendar'].includes(layout))) throw new Error(t("설정 데이터가 올바르지 않습니다."));
  if (pages !== null && !isNotionPages(JSON.parse(pages))) throw new Error(t("노트 페이지 데이터가 올바르지 않습니다."));
  return data;
}

export function replaceData(storage, data) {
  if (storage.replace) return storage.replace(data);
  const keys = [...BACKUP_KEYS, ...REMINDER_KEYS];
  const before = Object.fromEntries(keys.map((key) => [key, storage.getItem(key)]));
  const write = (key, value) => value === null ? storage.removeItem(key) : storage.setItem(key, value);
  try {
    for (const key of BACKUP_KEYS) write(key, data[key]);
    storage.removeItem(previousStorageKey(STORAGE_KEYS.reminders));
  } catch (error) {
    for (const key of keys) { try { write(key, before[key]); } catch { /* Preserve as much as possible if storage is unavailable. */ } }
    throw error;
  }
}
