export const STORAGE_KEYS = Object.freeze({
  shortcuts: 'moment.shortcuts.v1',
  rules: 'moment.categoryRules.v1',
  rulesEnabled: 'moment.categoryRules.enabled.v1',
  events: 'moment.events.v1',
  categories: 'moment.categories.v1',
  memo: 'moment.memo.v1',
  notionPages: 'moment.notion.pages.v1',
  userName: 'moment.user.name',
  language: 'moment.language.v1',
  theme: 'moment.theme.v1',
  accent: 'moment.accent.v1',
  volume: 'moment.volume.v1',
  reminderPosition: 'moment.reminderPosition.v1',
  reminderSound: 'moment.reminderSound.v1',
  snoozeMinutes: 'moment.snoozeMinutes.v1',
  widget: 'moment.widget.v1',
  widgetLayout: 'moment.widget.layout.v1',
  reminders: 'moment.reminders.v1',
});

export const MIGRATION_KEY = 'moment.storage.migrated.v1';

// Older installations and exported backups used the Dayframe prefix.
export function previousStorageKey(key) {
  return key.startsWith('moment.') ? `dayframe.${key.slice('moment.'.length)}` : key;
}

export function migrateStorage(storage) {
  if (storage.getItem(MIGRATION_KEY) === 'true') return;
  for (const key of Object.values(STORAGE_KEYS)) {
    if (storage.getItem(key) !== null) continue;
    const previous = storage.getItem(previousStorageKey(key));
    if (previous !== null) storage.setItem(key, previous);
  }
  // Keep the previous values as a fallback and only mark migration after every copy succeeds.
  storage.setItem(MIGRATION_KEY, 'true');
}
