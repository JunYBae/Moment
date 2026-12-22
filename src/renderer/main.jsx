import { t, setLanguage } from './shared/i18n.mjs';
import { STORAGE_KEYS } from './shared/storageKeys.mjs';
import { ask, notify } from './components/NoticeDialog.jsx';
import {parseBackup,createBackup} from './features/settings/backup.mjs';
import React from 'react';
import { createRoot } from 'react-dom/client';
import WidgetEditor, { applyWidgetTheme } from './features/events/WidgetEditor.jsx';
import App from './app/App.jsx';
import { initializeStorage, restoreStorage, storage } from './shared/storage.js';
import './styles/global.css';

if (window.widgetNotice) {
  const bridge = window.widgetNotice;
  bridge.init().then(async data=>{
    setLanguage(data.language);
    applyWidgetTheme(data);
    const stop=bridge.onTheme(applyWidgetTheme);
    document.documentElement.classList.add('widget-notice');
    document.title = data.options.title;
    bridge.finish(await ask({...data.options, onReady:bridge.ready}));
    stop?.();
  }).catch(()=>window.close());
} else if (window.widgetEditor) {
  window.widgetEditor.init().then(data=>{ setLanguage(data.language); createRoot(document.getElementById('root')).render(<WidgetEditor data={data} />); });
} else {
  startApp();
}

function startApp() {
  let storageError = null;
  try { initializeStorage(); setLanguage(storage.getItem(STORAGE_KEYS.language)); } catch (error) { storageError = error; }

  createRoot(document.getElementById('root')).render(storageError ? (
    <div role="alert" style={{ padding: 32 }}>
      {t("저장 데이터를 열지 못해 자동 저장을 중단했습니다. 원본을 보관하고 저장 공간을 확인하세요.")}
      {!storage ? <p>{t("저장소 연결을 확인한 뒤 앱을 다시 시작하세요. 기존 데이터는 변경하지 않았습니다.")}</p> : <>
      <button onClick={async()=>{try{await window.moment.exportBackup(JSON.stringify(createBackup(storage)))}catch{notify(t("내보내지 못했습니다."))}}}>{t("원본 내보내기")}</button>
      <button onClick={async()=>{
        try {
          const raw=await window.moment.chooseBackup();
          if(!raw)return;
          const data=parseBackup(raw.text);
          if(!await ask({ title: t("백업을 복원할까요?"), detail: t("원본을 저장한 뒤 현재 데이터를 선택한 백업으로 교체합니다."), icon: 'backup', danger: true, accept: t("복원") }))return;
          if(!await window.moment.exportBackup(JSON.stringify(createBackup(storage))))return;
          await window.moment.stageBackup();
          restoreStorage(data);
          await window.moment.resetReminders();
          location.reload();
        }catch(e){notify(e.message)}
      }}>{t("원본을 저장하고 백업 복원")}</button></>}
    </div>
  ) : (
    <React.StrictMode>
      <App />
    </React.StrictMode>
  ));
}
