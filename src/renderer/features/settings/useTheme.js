import { storage } from '../../shared/storage.js';
import { useLayoutEffect, useState } from 'react';
import { accentColors, isAccent } from './preferences.mjs';
import { resolveTheme } from './themes.mjs';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';

const KEY = STORAGE_KEYS.theme;

export default function useTheme() {
  const [theme, setTheme] = useState(() => {
    try { return resolveTheme(storage.getItem(KEY)).id; } catch { return 'dark'; }
  });
  const palette=theme;
  const [accent, setAccent] = useState(() => {
    try {
      const saved = storage.getItem(STORAGE_KEYS.accent);
      return isAccent(saved) ? saved : null;
    } catch { return null; }
  });
  useLayoutEffect(() => {
    const selected = resolveTheme(theme);
    document.documentElement.dataset.theme = selected.mode;
    document.documentElement.dataset.palette = palette;
    try { storage.setItem(KEY, theme); } catch { /* Retain the setting for this session. */ }
    const colors = accentColors(accent,selected.mode);
    const root = document.documentElement;
    root.toggleAttribute('data-custom-accent', Boolean(colors));
    for (const name of ['fill','ink','text']) {
      if (colors) root.style.setProperty('--accent-'+name, colors[name]);
      else root.style.removeProperty('--accent-'+name);
    }
    try {
      if (colors) storage.setItem(STORAGE_KEYS.accent, accent);
      else storage.removeItem(STORAGE_KEYS.accent);
    } catch { /* Session only */ }
    window.moment?.syncTheme?.(selected.mode, colors?.text ?? null, palette, colors?.fill ?? null);
  }, [theme, accent, palette]);
  return { theme, palette, setTheme, accent, setAccent };
}
