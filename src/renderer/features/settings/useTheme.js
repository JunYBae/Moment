import { useLayoutEffect, useState } from 'react';
import { accentColors, isAccent } from './preferences.mjs';
import { resolveTheme } from './themes.mjs';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';

const KEY = STORAGE_KEYS.theme;

export default function useTheme() {
  const [theme, setTheme] = useState(() => {
    try { return resolveTheme(localStorage.getItem(KEY)).id; } catch { return 'dark'; }
  });
  const [accent, setAccent] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.accent);
      return isAccent(saved) ? saved : null;
    } catch { return null; }
  });
  useLayoutEffect(() => {
    const selected = resolveTheme(theme);
    document.documentElement.dataset.theme = selected.mode;
    document.documentElement.dataset.palette = selected.id;
    try { localStorage.setItem(KEY, theme); } catch { /* Retain the setting for this session. */ }
    const colors = accentColors(accent,selected.mode);
    const root = document.documentElement;
    root.toggleAttribute('data-custom-accent', Boolean(colors));
    for (const name of ['fill','ink','text']) {
      if (colors) root.style.setProperty('--accent-'+name, colors[name]);
      else root.style.removeProperty('--accent-'+name);
    }
    try {
      if (colors) localStorage.setItem(STORAGE_KEYS.accent, accent);
      else localStorage.removeItem(STORAGE_KEYS.accent);
    } catch { /* Session only */ }
    window.moment?.syncTheme?.(selected.mode, colors?.text ?? null);
  }, [theme, accent]);
  return { theme, setTheme, accent, setAccent };
}
