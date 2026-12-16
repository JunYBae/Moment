import { storage } from '../../shared/storage.js';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { createBackup, parseBackup, replaceData } from './backup.mjs';
import { THEMES } from './themes.mjs';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';
import { DEFAULT_VOLUME, reminderPositions } from './preferences.mjs';

const tabs = [
  { id: 'all', label: '전체', icon: 'grid' },
  { id: 'ui', label: 'UI', icon: 'display' },
  { id: 'widget', label: '위젯', icon: 'widget' },
  { id: 'alerts', label: '알림', icon: 'bell' },
  { id: 'backup', label: '백업 및 복원', icon: 'backup' },
];

const swatches = [
  ['보라','#b28aee'], ['파랑','#4187ed'], ['하늘','#46b6e6'], ['청록','#14b8a6'],
  ['초록','#65b66a'], ['노랑','#eaba3f'], ['주황','#f28a46'], ['장미','#e36688'],
];

export default function SettingsDialog({ position, setPosition, accent, setAccent, volume, setVolume, sound, setSound, showBackup, unsaved, theme, setTheme, snoozeMinutes, setSnoozeMinutes, widgetEnabled, setWidgetEnabled, widgetLayout, setWidgetLayout, onClose }) {
  const [positionError, setPositionError] = useState(false);
  function choosePosition(id) {
    try {
      storage.setItem(STORAGE_KEYS.reminderPosition, id);
      setPosition(id);
      setPositionError(false);
    } catch { setPositionError(true); }
  }
  const [previewError,setPreviewError] = useState(false);
  async function preview() {
    try {
      setPreviewError(false);
      await window.moment.previewReminder();
    } catch { setPreviewError(true); }
  }
  const [backupMessage, setBackupMessage] = useState('');
  const [uploading,setUploading]=useState(()=>Boolean(window.momentUploads));
  useEffect(()=>{
    const refresh=()=>setUploading(Boolean(window.momentUploads));
    window.addEventListener('moment-upload',refresh);
    return ()=>window.removeEventListener('moment-upload',refresh);
  },[]);
  const [active, setActive] = useState(showBackup ? 'backup' : 'all');
  const dialog = useRef(null);
  const visible = id => active === 'all' || active === id;

  useEffect(() => {
    const previous = document.activeElement;
    dialog.current.querySelector('[aria-selected="true"]').focus();
    return () => previous?.focus();
  }, []);

  function moveTab(event, index) {
    const next = {
      ArrowUp: (index + tabs.length - 1) % tabs.length,
      ArrowDown: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(tabs[next].id);
    event.currentTarget.parentElement.children[next].focus();
  }

  function containFocus(event) {
    if (event.key !== 'Tab') return;
    const controls = dialog.current.querySelectorAll('button:enabled:not([tabindex="-1"]), input:enabled, select:enabled, [role="tabpanel"]');
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey ? event.target === first : event.target === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }
  const [busy, setBusy] = useState(false);
  async function exportData() {
    setBusy(true); setBackupMessage('');
    try {
      if (!window.moment?.exportBackup) throw new Error('데스크톱 앱에서 사용할 수 있습니다.');
      const text=JSON.stringify(createBackup(storage));
      parseBackup(text);
      setBackupMessage('첨부 파일까지 확인하고 있습니다…');
      const saved = await window.moment.exportBackup(text);
      if (saved) setBackupMessage('전체 백업을 저장했습니다. 첨부 파일 '+saved.count+'개 포함');
    } catch (error) { setBackupMessage(`내보내지 못했습니다. ${error.message}`); }
    finally { setBusy(false); }
  }
  async function importData() {
    setBusy(true); setBackupMessage('');
    try {
      if (!window.moment?.chooseBackup) throw new Error('데스크톱 앱에서 사용할 수 있습니다.');
      const selected=await window.moment.chooseBackup();
      if(!selected)return;
      const {text,count:attachments}=selected;
      const data = parseBackup(text);
      const count=k=>JSON.parse(data[k]||'[]').length;
      if (!window.confirm('일정 '+count('moment.events.v1')+'개와 문서 '+count('moment.notion.pages.v1')+'개, 첨부 파일 '+attachments+'개를 복원합니다. 현재 데이터와 설정이 교체됩니다. 계속할까요?')) return;
      if (window.confirm('교체 전 현재 데이터를 별도 파일로 보관할까요?')) {
        if (!await window.moment.exportBackup(JSON.stringify(createBackup(storage)))) return;
      }
      setBackupMessage('첨부 파일을 검증하고 있습니다…');
      await window.moment.stageBackup();
      replaceData(storage, data);
      try { await window.moment.resetReminders(); }
      finally { window.location.reload(); }
    } catch (error) { setBackupMessage(`불러오지 못했습니다. ${error.message}`); }
    finally { await window.moment?.cancelBackup?.(); setBusy(false); }
  }
  useEffect(() => {
    function onKeyDown(event) { if (!busy && event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose,busy]);

  return <div className="dialog-backdrop settings-backdrop" onMouseDown={busy?undefined:onClose}>
    <section ref={dialog} onKeyDown={containFocus} className="dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title" onMouseDown={(event) => event.stopPropagation()}>
      <div className="settings-sidebar">
        <h2 id="settings-title">설정</h2>
        <div role="tablist" aria-orientation="vertical" aria-label="설정 카테고리">
          {tabs.map(({ id, label, icon }, index) => (
            <button type="button" role="tab" key={id} id={'settings-tab-' + id}
              aria-selected={active === id} aria-controls="settings-panel" tabIndex={active === id ? 0 : -1}
              onClick={() => setActive(id)} onKeyDown={event => moveTab(event, index)}>
              <Icon name={icon} size={17} />{label}
            </button>
          ))}
        </div>
        {window.moment?.version && <small>{window.moment.development ? 'Moment Dev' : 'Moment'} v{window.moment.version}</small>}
      </div>
      <div className="settings-main">
        <div className="settings-heading">
          <strong>{active === 'all' ? '전체 설정' : tabs.find(tab => tab.id === active).label}</strong>
          <button type="button" className="icon-button" disabled={busy} aria-label="닫기" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div key={active} id="settings-panel" role="tabpanel" tabIndex={0} aria-labelledby={'settings-tab-' + active}>
          {visible('ui') && <div className="settings-section"><h3>화면 테마</h3><p>마음에 드는 분위기를 선택하세요.</p>
            <div className="theme-options" role="group" aria-label="화면 테마">
              {THEMES.map((option) => <button key={option.id} type="button" className={`theme-option ${theme === option.id ? 'selected' : ''}`} aria-pressed={theme === option.id} onClick={() => setTheme(option.id)}>
                <span className={`theme-preview theme-preview-${option.id}`} aria-hidden="true"><i /><span><i /><i /></span></span>
                <span className="theme-option-copy"><strong>{option.label}</strong><small>{option.description}</small></span>
                <span className="theme-option-check" aria-hidden="true">{theme === option.id && <Icon name="check" size={13} />}</span>
              </button>)}
            </div>
          </div>}
          {visible('ui') && <div className="settings-section accent-settings">
            <div className="accent-heading"><h3>강조색</h3>
              <button type="button" disabled={!accent} onClick={()=>setAccent(null)}>테마 기본색으로</button>
            </div>
            <p>테마를 바꿔도 선택한 강조색은 유지됩니다.</p>
            <div className="accent-swatches" role="group" aria-label="강조색 선택">
              {swatches.map(([label,hex])=><button type="button" key={hex} title={label} aria-label={label}
                style={{backgroundColor:hex}} aria-pressed={accent===hex} onClick={()=>setAccent(hex)}>
                {accent===hex && <Icon name="check" size={16}/>}
              </button>)}
            </div>
            <label className="custom-color">
              <input type="color" aria-label="직접 강조색 선택" value={accent||'#b28aee'} onChange={e=>setAccent(e.target.value)}/>
              직접 선택 <span>{accent?.toUpperCase() || '테마 기본색'}</span>
            </label>
          </div>}
          {visible('widget') && <div className="settings-section widget-settings">
            <div><h3>바탕화면 위젯</h3><p>일정 확인과 추가, 완료를 바탕화면에서 처리합니다.</p></div>
            <button type="button" className="all-day-toggle" role="switch" aria-label="바탕화면 위젯 표시" aria-checked={widgetEnabled} onClick={() => setWidgetEnabled(!widgetEnabled)}><span /></button>
            <p className="widget-settings-note">상단을 끌어 이동하고 핀 고정, 투명도, 접기를 조절하세요. 표시·숨기기 단축키는 {window.moment?.development ? 'Ctrl+Alt+Shift+W' : 'Ctrl+Alt+W'}입니다.</p>
            <div className="widget-layout-options" role="group" aria-label="위젯 종류">
              {[{ id: 'list', label: '기본형', description: '오늘 일정 목록' }, { id: 'calendar', label: '캘린더형', description: '달력과 날짜별 일정' }].map((option) => <button type="button" key={option.id} className={`widget-layout-option ${widgetLayout === option.id ? 'selected' : ''}`} aria-pressed={widgetLayout === option.id} onClick={() => setWidgetLayout(option.id)}><strong>{option.label}</strong><span>{option.description}</span></button>)}
            </div>
          </div>}
          {visible('alerts') && <div className="settings-section snooze-settings">
            <div><h3>일정 알림</h3><p>시간이 있는 미완료 일정에 팝업을 표시합니다.</p></div>
            <button type="button" className="primary-button alarm-preview" onClick={preview}>알림 테스트</button>
            <div className="position-picker">
              <h3>팝업 위치</h3>
              <div className="position-options" role="group" aria-label="팝업 위치">
                {reminderPositions.map(({ id, label }) => (
                  <button type="button" key={id} aria-pressed={position === id}
                    className={'theme-option position-option' + (position === id ? ' selected' : '')}
                    onClick={() => choosePosition(id)}>
                    <span className="position-screen" data-position={id} aria-hidden="true"><i /></span>
                    <span className="theme-option-copy"><strong>{label}</strong></span>
                    <span className="theme-option-check" aria-hidden="true">{position === id && <Icon name="check" size={13} />}</span>
                  </button>
                ))}
              </div>
              {positionError && <div role="alert">알림 위치를 저장하지 못했습니다. 다시 선택해 주세요.</div>}
            </div>
            <div className="alarm-row">
              <span>알림음 · {sound && volume ? '소리와 팝업' : '팝업만 표시'}</span>
              <button type="button" className="all-day-toggle" role="switch" aria-label="알림음" aria-checked={sound && volume > 0} onClick={()=>{ if (!volume) setVolume(DEFAULT_VOLUME); setSound(!sound || !volume); }}><span /></button>
            </div>
            <div className="volume-control">
              <label htmlFor="alarm-volume">알림 음량</label>
              <input id="alarm-volume" type="range" min="0" max="100" value={volume}
                aria-valuetext={volume+'%'} onChange={e=>{setVolume(Number(e.target.value));setSound(Number(e.target.value)>0)}}/>
              <output htmlFor="alarm-volume">{volume}%</output>
            </div>
            {previewError && <div role="alert">알림 창을 열지 못했습니다. 데스크톱 앱에서 다시 시도하세요.</div>}
            <div><h3>다시 알림</h3><p>알림을 잠시 미룰 시간을 선택하세요.</p></div>
            <label className="snooze-select-wrap"><span className="sr-only">다시 알림 간격</span><select value={snoozeMinutes} onChange={(event) => setSnoozeMinutes(Number(event.target.value))}>{Array.from({ length: 60 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}분 후</option>)}</select></label>
            <p className="snooze-explanation">다시 알림은 시작 또는 종료 시각을 넘기지 않습니다. 트레이에 숨겨도 알림이 오지만 앱을 완전히 종료하면 중단됩니다.</p>
          </div>}
          {visible('backup') && <div className="settings-section data-settings">
            <h3>전체 백업 및 복원</h3><p>일정, 문서, 데이터베이스, 설정과 첨부 원본을 .moment 파일 하나로 저장하고 복원합니다.</p>
            {uploading&&<p role="status">첨부 파일을 저장한 후 이용할 수 있습니다.</p>}
            {unsaved&&<p role="alert">저장 실패를 해결한 후 백업을 이용하세요.</p>}<div className="data-actions"><button type="button" onClick={exportData} disabled={busy||unsaved||uploading}>데이터 내보내기</button><button type="button" onClick={importData} disabled={busy||unsaved||uploading}>데이터 불러오기</button></div>
            <p className="data-warning">불러오면 현재 데이터가 모두 교체됩니다. 외부 링크는 주소만 저장됩니다.</p>
            {backupMessage && <p className="data-status" role="status">{backupMessage}</p>}
          </div>}
        </div>
      </div>
    </section>
  </div>;
}
