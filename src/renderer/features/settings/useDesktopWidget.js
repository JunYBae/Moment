import { useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';

function widgetSetting(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export default function useDesktopWidget(events, categories, palette) {
  const [widgetEnabled, setWidgetEnabled] = useState(() => (widgetSetting(STORAGE_KEYS.widget) ?? String(!window.moment?.development)) === 'true');
  const [widgetLayout, setWidgetLayout] = useState(() => widgetSetting(STORAGE_KEYS.widgetLayout) === 'calendar' ? 'calendar' : 'list');

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.widget, String(widgetEnabled)); } catch { /* Keep the setting for this session. */ }
    try { localStorage.setItem(STORAGE_KEYS.widgetLayout, widgetLayout); } catch { /* Keep the setting for this session. */ }
  }, [widgetEnabled, widgetLayout]);

  useEffect(() => {
    window.moment?.syncWidget?.(widgetEnabled, events, categories, widgetLayout, palette);
  }, [widgetEnabled, widgetLayout, events, categories, palette]);

  useEffect(() => window.moment?.onWidgetHidden?.(() => setWidgetEnabled(false)), []);

  return { widgetEnabled, setWidgetEnabled, widgetLayout, setWidgetLayout };
}
