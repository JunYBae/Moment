import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';

export const SNOOZE_STORAGE_KEY = STORAGE_KEYS.snoozeMinutes;

export function loadSnoozeMinutes(storage) {
  try {
    const value = Number(storage.getItem(SNOOZE_STORAGE_KEY));
    return Number.isInteger(value) && value >= 1 && value <= 60 ? value : 5;
  } catch { return 5; }
}

export function saveSnoozeMinutes(storage, minutes) {
  try { storage.setItem(SNOOZE_STORAGE_KEY, String(minutes)); } catch { /* Keep the selection for this session. */ }
}
