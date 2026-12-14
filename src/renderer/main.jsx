import {parseBackup,createBackup} from './features/settings/backup.mjs';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App.jsx';
import { initializeStorage, restoreStorage, storage } from './shared/storage.js';
import './styles/global.css';

let storageError = null;
try { initializeStorage(); } catch (error) { storageError = error; }

createRoot(document.getElementById('root')).render(storageError ? (
  <div role="alert" style={{ padding: 32 }}>
    저장 데이터를 열지 못해 자동 저장을 중단했습니다. 원본을 보관하고 저장 공간을 확인하세요.
    {!storage ? <p>저장소 연결을 확인한 뒤 앱을 다시 시작하세요. 기존 데이터는 변경하지 않았습니다.</p> : <>
    <button onClick={async()=>{try{await window.moment.exportBackup(JSON.stringify(createBackup(storage)))}catch{alert('내보내지 못했습니다.')}}}>원본 내보내기</button>
    <button onClick={async()=>{
      try {
        const raw=await window.moment.chooseBackup();
        if(!raw)return;
        const data=parseBackup(raw.text);
        if(!confirm('현재 데이터를 선택한 백업으로 교체할까요?'))return;
        if(!await window.moment.exportBackup(JSON.stringify(createBackup(storage))))return;
        await window.moment.stageBackup();
        restoreStorage(data);
        await window.moment.resetReminders();
        location.reload();
      }catch(e){alert(e.message)}
    }}>원본을 저장하고 백업 복원</button></>}
  </div>
) : (
  <React.StrictMode>
    <App />
  </React.StrictMode>
));
