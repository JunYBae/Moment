import { storage } from '../../shared/storage.js';
import { useLayoutEffect, useState } from 'react';
import { loadSnoozeMinutes, saveSnoozeMinutes } from './snoozeSettings.mjs';

import { DEFAULT_VOLUME, isReminderPosition, isVolume } from './preferences.mjs';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';

export default function useSnoozeMinutes() {
  const [position, setPosition] = useState(() => {
    const saved = storage.getItem(STORAGE_KEYS.reminderPosition);
    return isReminderPosition(saved) ? saved : window.moment?.development ? 'left' : 'right';
  });
  useLayoutEffect(() => {
    window.moment?.setReminderPosition?.(position);
  }, [position]);
  const [volume, setVolume] = useState(() => {
    try {
      const saved = storage.getItem(STORAGE_KEYS.volume);
      return isVolume(saved) ? Number(saved) : DEFAULT_VOLUME;
    } catch { return DEFAULT_VOLUME; }
  });
  const [sound, setSound] = useState(() => {
    try { return storage.getItem(STORAGE_KEYS.reminderSound) !== 'false'; } catch { return true; }
  });
  useLayoutEffect(() => {
    window.moment?.setReminderSound?.(sound,volume);
    try { storage.setItem(STORAGE_KEYS.volume, String(volume)); } catch { /* Session only */ }
    try { storage.setItem(STORAGE_KEYS.reminderSound, String(sound)); } catch { /* Session only. */ }
  }, [sound,volume]);
  const [snoozeMinutes, setSnoozeMinutes] = useState(() => {
    try { return loadSnoozeMinutes(storage); } catch { return 5; }
  });
  useLayoutEffect(() => {
    try { saveSnoozeMinutes(storage, snoozeMinutes); } catch { /* Keep the setting for this session. */ }
    window.moment?.syncSnoozeMinutes?.(snoozeMinutes);
  }, [snoozeMinutes]);
  return { position, setPosition, snoozeMinutes, setSnoozeMinutes, sound, setSound, volume, setVolume };
}
