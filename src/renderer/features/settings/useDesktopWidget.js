import { storage } from '../../shared/storage.js';
import { useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';

function widgetSetting(key) {
  try { return storage.getItem(key); } catch { return null; }
}

export default function useDesktopWidget(events, categories, palette, favorites) {
  const [widgetPreferences,update]=useState({opacity:100,favorites:true,monthDots:true});
  useEffect(()=>window.moment?.onWidgetPreferences?.(update),[]);
  function setWidgetPreference(key,value) {
    update(prev=>({...prev,[key]:value}));
    window.moment?.setWidgetPreference?.(key,value);
  }
  const [widgetEnabled, setWidgetEnabled] = useState(() => (widgetSetting(STORAGE_KEYS.widget) ?? String(!window.moment?.development)) === 'true');
  const [widgetLayout, setWidgetLayout] = useState(() => widgetSetting(STORAGE_KEYS.widgetLayout) === 'calendar' ? 'calendar' : 'list');

  useEffect(() => {
    try { storage.setItem(STORAGE_KEYS.widget, String(widgetEnabled)); } catch { /* Keep the setting for this session. */ }
    try { storage.setItem(STORAGE_KEYS.widgetLayout, widgetLayout); } catch { /* Keep the setting for this session. */ }
  }, [widgetEnabled, widgetLayout]);

  useEffect(() => {
    window.moment?.syncWidget?.(widgetEnabled, events, categories, widgetLayout, palette, favorites);
  }, [widgetEnabled, widgetLayout, events, categories, palette, favorites]);

  useEffect(() => window.moment?.onWidgetVisibility?.(setWidgetEnabled), []);

  return { widgetPreferences, setWidgetPreference, widgetEnabled, setWidgetEnabled, widgetLayout, setWidgetLayout };
}
