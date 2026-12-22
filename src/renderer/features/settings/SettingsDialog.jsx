import RuleSettings from '../categories/RuleSettings.jsx';
import { t, locale } from '../../shared/i18n.mjs';
import { ask } from '../../components/NoticeDialog.jsx';
import { storage } from '../../shared/storage.js';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { createBackup, parseBackup, replaceData } from './backup.mjs';
import { THEMES } from './themes.mjs';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';
import { DEFAULT_VOLUME, reminderPositions } from './preferences.mjs';

const tabs = [
  { id: 'all', label: '전체', icon: 'grid' },
  { id: 'language', label: '언어', icon: 'language' },
  { id: 'ui', label: 'UI', icon: 'display' },
  { id: 'widget', label: '위젯', icon: 'widget' },
  { id: 'alerts', label: '알림', icon: 'bell' },
  { id: 'rules', label: '자동 분류', icon: 'outline' },
  { id: 'backup', label: '백업 및 복원', icon: 'backup' },
  { id: 'labs', label: '실험실', icon: 'flask' },
];

const swatches = [
  ['보라','#b28aee'], ['파랑','#4187ed'], ['하늘','#46b6e6'], ['청록','#14b8a6'],
  ['초록','#65b66a'], ['노랑','#eaba3f'], ['주황','#f28a46'], ['장미','#e36688'],
];

function StartupSetting() {
  const [enabled,setEnabled] = useState(null);
  const [pending,setPending] = useState(true);
  const [error,setError] = useState('');
  const request = useRef(0);
  async function refresh(next) {
    const id = ++request.current;
    setPending(true);
    setError('');
    try {
      const value = next === undefined ? await window.moment?.readStartup?.() : await window.moment.setStartup(next);
      if (id !== request.current) return;
      setEnabled(value);
      if (next !== undefined && value !== next) setError(t("변경이 적용되지 않았습니다. Windows 설정의 시작 앱을 확인하세요."));
    } catch {
      if (id === request.current) setError(t("자동 실행 설정을 확인하지 못했습니다. 잠시 후 다시 시도하세요."));
    } finally {
      if (id === request.current) setPending(false);
    }
  }
  useEffect(()=>{
    const reload = ()=>refresh();
    reload();
    window.addEventListener('focus',reload);
    return ()=>{ request.current++; window.removeEventListener('focus',reload); };
  },[]);
  return <div className="settings-section startup-setting">
    <div>
      <h3 id="startup-label">{t("Windows 로그인 시 자동 실행")}</h3>
      <p id="startup-description">{error || (enabled == null && !pending
        ? t("Windows용 설치형과 무설치형에서 사용할 수 있습니다.")
        : t("이 PC에서 Windows에 로그인하면 Moment가 열립니다."))}</p>
    </div>
    {error && enabled == null
      ? <button type="button" className="secondary-button" onClick={()=>refresh()}>{t("다시 시도")}</button>
      : <button type="button" className="all-day-toggle" role="switch" aria-labelledby="startup-label"
          aria-describedby="startup-description" aria-checked={enabled===true} disabled={pending || enabled==null}
          onClick={()=>refresh(!enabled)}><span /></button>}
  </div>;
}

export default function SettingsDialog({ classification, language, changeLanguage, outlook, position, setPosition, accent, setAccent, volume, setVolume, sound, setSound, showBackup, unsaved, theme, setTheme, snoozeMinutes, setSnoozeMinutes, widgetEnabled, setWidgetEnabled, widgetLayout, setWidgetLayout, widgetPreferences, setWidgetPreference, onClose }) {
  const [languageError,setLanguageError] = useState(false);
  function chooseLanguage(code) {
    try {
      storage.setItem(STORAGE_KEYS.language,code);
      if (code !== language) setBackupMessage('');
      changeLanguage(code);
      setLanguageError(false);
    } catch { setLanguageError(true); }
  }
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
      if (!window.moment?.exportBackup) throw new Error(t("데스크톱 앱에서 사용할 수 있습니다."));
      const text=JSON.stringify(createBackup(storage));
      parseBackup(text);
      setBackupMessage(t("첨부 파일까지 확인하고 있습니다…"));
      const saved = await window.moment.exportBackup(text);
      setBackupMessage(saved ? t("전체 백업을 저장했습니다. 첨부 파일 {}개 포함",saved.count) : '');
    } catch (error) { setBackupMessage(t("내보내지 못했습니다. {}", error.message)); }
    finally { setBusy(false); }
  }
  async function importData() {
    if (outlook.syncing) return;
    outlook.restoring.current = true;
    setBusy(true); setBackupMessage('');
    try {
      if (!window.moment?.chooseBackup) throw new Error(t("데스크톱 앱에서 사용할 수 있습니다."));
      const selected=await window.moment.chooseBackup();
      if(!selected)return;
      const {text,count:attachments}=selected;
      const data = parseBackup(text);
      const count=k=>JSON.parse(data[k]||'[]').length;
      if (!await ask({
        title: t("백업으로 교체할까요?"), icon: 'backup', danger: true, accept: t("계속"),
        subject: t('일정 {}개 · 문서 {}개 · 첨부 파일 {}개',count('moment.events.v1'),count('moment.notion.pages.v1'),attachments),
        detail: t("현재 데이터와 설정이 교체됩니다. Outlook 연동과 해당 일정의 메모·완료 기록도 삭제되며 복구할 수 없습니다."),
      })) return;
      const keep = await ask({
        title: t("현재 데이터를 보관할까요?"), icon: 'backup', accept: t("백업 저장"), cancel: t("백업 없이 계속"),
        detail: t("복원 전에 현재 데이터를 별도 파일로 저장할 수 있어요. Outlook 연동 정보와 일정은 제외됩니다."),
      });
      if (keep == null) return;
      if (keep) {
        if (!await window.moment.exportBackup(JSON.stringify(createBackup(storage)))) return;
      }
      setBackupMessage(t("첨부 파일을 검증하고 있습니다…"));
      await window.moment.stageBackup();
      replaceData(storage, data);
      try { await window.moment.resetReminders(); }
      finally { window.location.reload(); }
    } catch (error) { setBackupMessage(t("불러오지 못했습니다. {}", error.message)); }
    finally { outlook.restoring.current = false; await window.moment?.cancelBackup?.(); setBusy(false); }
  }
  useEffect(() => {
    function onKeyDown(event) { if (!busy && event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose,busy]);

  return <div className="dialog-backdrop settings-backdrop" onMouseDown={busy?undefined:onClose}>
    <section ref={dialog} onKeyDown={containFocus} className="dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title" onMouseDown={(event) => event.stopPropagation()}>
      <div className="settings-sidebar">
        <h2 id="settings-title">{t("설정")}</h2>
        <div role="tablist" aria-orientation="vertical" aria-label={t("설정 카테고리")}>
          {tabs.map(({ id, label, icon }, index) => (
            <button type="button" role="tab" key={id} id={'settings-tab-' + id}
              aria-selected={active === id} aria-controls="settings-panel" tabIndex={active === id ? 0 : -1}
              onClick={() => setActive(id)} onKeyDown={event => moveTab(event, index)}>
              <Icon name={icon} size={17} />{t(label)}
            </button>
          ))}
        </div>
        {window.moment?.version && <small>{window.moment.development ? 'Moment Dev' : 'Moment'} v{window.moment.version}</small>}
      </div>
      <div className="settings-main">
        <div className="settings-heading">
          <strong>{active === 'all' ? t("전체 설정") : t(tabs.find(tab => tab.id === active).label)}</strong>
          <button type="button" className="icon-button" disabled={busy} aria-label={t("닫기")} onClick={onClose}><Icon name="close" /></button>
        </div>
        <div key={active} id="settings-panel" role="tabpanel" tabIndex={0} aria-labelledby={'settings-tab-' + active}>
          {active === 'all' && <StartupSetting />}
          {visible('language') && <section className="settings-section language-settings">
            <h3 id="language-heading">{t('표시 언어')}</h3>
            <p>{t('사용할 언어를 선택하세요.')}</p>
            <div role="group" aria-labelledby="language-heading">
              {[['ko','한국어'],['en','English'],['ja','日本語']].map(([code,name])=>(
                <button type="button" key={code} lang={code} disabled={busy} aria-pressed={language===code} onClick={()=>chooseLanguage(code)}>
                  <span>{code.toUpperCase()}</span><strong>{name}</strong>
                  {language===code && <Icon name="check" size={18}/>}
                </button>
              ))}
            </div>
            {languageError && <div role="alert">{t('언어 설정을 저장하지 못했습니다.')}</div>}
          </section>}
          {visible('rules') && <RuleSettings model={classification} busy={busy || outlook.syncing || unsaved}/>}
          {visible('ui') && <div className="settings-section"><h3>{t("화면 테마")}</h3><p>{t("마음에 드는 분위기를 선택하세요.")}</p>
            <div className="theme-options" role="group" aria-label={t("화면 테마")}>
              {THEMES.map((option) => <button key={option.id} type="button" className={`theme-option ${theme===option.id ? 'selected' : ''}`} aria-pressed={theme===option.id} onClick={() => setTheme(option.id)}>
                <span className={`theme-preview theme-preview-${option.id}`} aria-hidden="true"><i /><span><i /><i /></span></span>
                <span className="theme-option-copy"><strong>{t(option.label)}</strong><small>{t(option.description)}</small></span>
                <span className="theme-option-check" aria-hidden="true">{theme===option.id && <Icon name="check" size={13} />}</span>
              </button>)}
            </div>
          </div>}
          {visible('ui') && <div className="settings-section accent-settings">
            <div className="accent-heading"><h3>{t("강조색")}</h3>
              <button type="button" disabled={!accent} onClick={()=>setAccent(null)}>{t("테마 기본색으로")}</button>
            </div>
            <p>{t("테마를 바꿔도 선택한 강조색은 유지됩니다.")}</p>
            <div className="accent-swatches" role="group" aria-label={t("강조색 선택")}>
              {swatches.map(([label,hex])=><button type="button" key={hex} title={t(label)} aria-label={t(label)}
                style={{backgroundColor:hex}} aria-pressed={accent===hex} onClick={()=>setAccent(hex)}>
                {accent===hex && <Icon name="check" size={16}/>}
              </button>)}
            </div>
            <label className="custom-color">
              <input type="color" aria-label={t("직접 강조색 선택")} value={accent||'#b28aee'} onChange={e=>setAccent(e.target.value)}/>
              {t("직접 선택")} <span>{accent?.toUpperCase() || t("테마 기본색")}</span>
            </label>
          </div>}
          {visible('widget') && <div className="settings-section widget-settings">
            <div><h3>{t("바탕화면 위젯")}</h3><p>{t("일정 확인과 추가, 완료를 바탕화면에서 처리합니다.")}</p></div>
            <button type="button" className="all-day-toggle" role="switch" aria-label={t("바탕화면 위젯 표시")} aria-checked={widgetEnabled} onClick={() => setWidgetEnabled(!widgetEnabled)}><span /></button>
            <p className="widget-settings-note">{t("상단을 끌어 이동하고 핀 고정, 투명도, 접기를 조절하세요. 표시·숨기기 단축키는")} {window.moment?.development ? 'Ctrl+Alt+Shift+W' : 'Ctrl+Alt+W'}{t("입니다.")}</p>
            <label className="widget-opacity">
              <strong>{t("불투명도")}</strong>
              <input type="range" min="40" max="100" aria-label={t("불투명도")} value={widgetPreferences.opacity} onChange={e=>setWidgetPreference('opacity',Number(e.target.value))}/>
              <output>{widgetPreferences.opacity}%</output>
            </label>
            <strong>{t('즐겨찾기 바로가기 표시')}</strong>
            <button type="button" className="all-day-toggle" role="switch" aria-label={t('즐겨찾기 바로가기 표시')} aria-checked={widgetPreferences.favorites} onClick={()=>setWidgetPreference('favorites',!widgetPreferences.favorites)}><span/></button>
            <div className="widget-layout-options" role="group" aria-label={t("위젯 종류")}>
              {[{ id: 'list', label: t("기본형"), description: t("오늘 일정 목록") }, { id: 'calendar', label: t("캘린더형"), description: t("달력과 날짜별 일정") }].map((option) => <button type="button" key={option.id} className={`widget-layout-option ${widgetLayout === option.id ? 'selected' : ''}`} aria-pressed={widgetLayout === option.id} onClick={() => setWidgetLayout(option.id)}><strong>{option.label}</strong><span>{option.description}</span></button>)}
            </div>
            <div className="widget-month-display">
              <strong>{t('월간 달력 일정 표시')}</strong>
              <div role="group" aria-label={t('월간 달력 일정 표시')}>
                {[false,true].map(dots=><button type="button" key={String(dots)}
                  aria-pressed={(widgetPreferences.monthDots!==false)===dots} onClick={()=>setWidgetPreference('monthDots',dots)}>
                  <span className={dots?'preview-dots':'preview-bar'} aria-hidden="true"/>
                  {dots?t('점으로 표시'):t('제목 표시')}
                </button>)}
              </div>
            </div>
          </div>}
          {visible('alerts') && <div className="settings-section snooze-settings">
            <div><h3>{t("일정 알림")}</h3><p>{t("시간이 있는 미완료 일정에 팝업을 표시합니다.")}</p></div>
            <button type="button" className="primary-button alarm-preview" onClick={preview}>{t("알림 테스트")}</button>
            <div className="position-picker">
              <h3>{t("팝업 위치")}</h3>
              <div className="position-options" role="group" aria-label={t("팝업 위치")}>
                {reminderPositions.map(({ id, label }) => (
                  <button type="button" key={id} aria-pressed={position === id}
                    className={'theme-option position-option' + (position === id ? ' selected' : '')}
                    onClick={() => choosePosition(id)}>
                    <span className="position-screen" data-position={id} aria-hidden="true"><i /></span>
                    <span className="theme-option-copy"><strong>{t(label)}</strong></span>
                    <span className="theme-option-check" aria-hidden="true">{position === id && <Icon name="check" size={13} />}</span>
                  </button>
                ))}
              </div>
              {positionError && <div role="alert">{t("알림 위치를 저장하지 못했습니다. 다시 선택해 주세요.")}</div>}
            </div>
            <div className="alarm-row">
              <span>{t("알림음 ·")} {sound && volume ? t("소리와 팝업") : t("팝업만 표시")}</span>
              <button type="button" className="all-day-toggle" role="switch" aria-label={t("알림음")} aria-checked={sound && volume > 0} onClick={()=>{ if (!volume) setVolume(DEFAULT_VOLUME); setSound(!sound || !volume); }}><span /></button>
            </div>
            <div className="volume-control">
              <label htmlFor="alarm-volume">{t("알림 음량")}</label>
              <input id="alarm-volume" type="range" min="0" max="100" value={volume}
                aria-valuetext={volume+'%'} onChange={e=>{setVolume(Number(e.target.value));setSound(Number(e.target.value)>0)}}/>
              <output htmlFor="alarm-volume">{volume}%</output>
            </div>
            {previewError && <div role="alert">{t("알림 창을 열지 못했습니다. 데스크톱 앱에서 다시 시도하세요.")}</div>}
            <div><h3>{t("다시 알림")}</h3><p>{t("알림을 잠시 미룰 시간을 선택하세요.")}</p></div>
            <label className="snooze-select-wrap"><span className="sr-only">{t("다시 알림 간격")}</span><select value={snoozeMinutes} onChange={(event) => setSnoozeMinutes(Number(event.target.value))}>{Array.from({ length: 60 }, (_, index) => <option key={index + 1} value={index + 1}>{t("{}분 후",index+1)}</option>)}</select></label>
            <p className="snooze-explanation">{t("다시 알림은 시작 또는 종료 시각을 넘기지 않습니다. 트레이에 숨겨도 알림이 오지만 앱을 완전히 종료하면 중단됩니다.")}</p>
          </div>}
          {visible('backup') && <div className="settings-section data-settings">
            <h3>{t("전체 백업 및 복원")}</h3><p>{t("일정, 문서, 데이터베이스, 설정과 첨부 원본을 .moment 파일 하나로 저장하고 복원합니다.")}</p>
            {uploading&&<p role="status">{t("첨부 파일을 저장한 후 이용할 수 있습니다.")}</p>}
            {unsaved&&<p role="alert">{t("저장 실패를 해결한 후 백업을 이용하세요.")}</p>}<div className="data-actions"><button type="button" onClick={exportData} disabled={busy||unsaved||uploading}>{t("데이터 내보내기")}</button><button type="button" onClick={importData} disabled={busy||unsaved||uploading||outlook.syncing}>{t("데이터 불러오기")}</button></div>
            <p className="data-warning">{t("Outlook 연동, 일정, 메모, 설정, 알림 및 완료 기록은 백업되지 않으며 복원 시 삭제됩니다.")}</p>
            <p className="data-warning">{t("불러오면 현재 데이터가 모두 교체됩니다. 외부 링크는 주소만 저장됩니다.")}</p>
            {backupMessage && <p className="data-status" role="status">{backupMessage}</p>}
          </div>}
          {visible('labs') && <div className="settings-section">
            <h3>Outlook Classic {outlook.connected && <span className="outlook-connected">{t("연동됨")}</span>}</h3>
            <p>{t("기본 캘린더에서 오늘 기준 앞뒤 15일씩 총 31일의 일정을 읽습니다. Outlook 원본은 변경하지 않습니다.")}</p>
            {outlook.connected && <dl className="outlook-info">
              <dt>{t("계정")}</dt><dd>{outlook.account || t("기본 계정")}</dd>
              <dt>{t("캘린더")}</dt><dd>{outlook.name || t("기본 일정")} · {outlook.events.length}{t("개 (반복 일정은 한 건으로 계산)")}</dd>
              <dt>{t("마지막 동기화")}</dt><dd>{outlook.last_sync_at ? new Date(outlook.last_sync_at).toLocaleString(locale()) : t("기록 없음")}</dd>
              <dt><label htmlFor="outlook-interval">{t("자동 동기화")}</label></dt>
              <dd><select id="outlook-interval" value={outlook.sync_interval} disabled={busy || outlook.syncing}
                onChange={event=>outlook.interval(Number(event.target.value))}>
                {[0,5,15,30,60].map(value=><option key={value} value={value}>{value ? t("{}분마다",value) : t("끄기")}</option>)}
              </select></dd>
            </dl>}
            <p>{!outlook.connected ? t("연동 후 앱 시작 시와 5분마다 동기화합니다. Outlook이 실행될 수 있습니다.") : t("자동 동기화를 켜면 앱을 시작할 때도 일정을 가져옵니다.")}</p>
            <p>{t("Outlook 일정에 작성한 메모와 설정은 백업되지 않습니다. 연동 해제 또는 전체 복원 시 삭제됩니다.")}</p>
            <div className="data-actions">
              <button type="button" disabled={busy || outlook.syncing || !outlook.available} onClick={outlook.sync}>
                {outlook.syncing ? t("동기화 중…") : outlook.connected ? t("지금 동기화") : t("Outlook Classic 연동")}
              </button>
              {outlook.connected && <button type="button" disabled={busy || outlook.syncing} onClick={outlook.disconnect}>{t("연동 해제")}</button>}
            </div>
            {!outlook.available && <p>{t("Windows 데스크톱 앱에서 연동할 수 있습니다.")}</p>}
            {outlook.error && <p className="data-status" role="alert">{outlook.error}</p>}
          </div>}
        </div>
      </div>
    </section>
  </div>;
}
