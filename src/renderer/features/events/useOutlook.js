import { t } from '../../shared/i18n.mjs';
import { ask, notify } from '../../components/NoticeDialog.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { keyOf } from '../../shared/date.mjs';
import { outlookWindowEvents } from './recurrence.mjs';

export default function useOutlook(now) {
  const today = keyOf(now);
  const bridge = window.momentRecords;
  const [data, setData] = useState(() => bridge?.outlook?.() ?? {connected:false, events:[]});
  const [syncing,setSyncing] = useState(false);
  const [error,setError] = useState('');
  const running = useRef(false);
  const restoring = useRef(false);
  const sync = useCallback(async () => {
    if (running.current || restoring.current || !bridge?.syncOutlook) return;
    running.current = true;
    setSyncing(true);
    setError('');
    try { setData(await bridge.syncOutlook()); }
    catch { setError(t("동기화하지 못했습니다. Outlook Classic의 로그인 상태와 기본 캘린더를 확인하세요. 기존 일정은 유지됩니다.")); }
    finally { running.current = false; setSyncing(false); }
  }, [bridge]);

  const lastDay = useRef(null);
  useEffect(() => {
    const dayChanged = lastDay.current !== today;
    lastDay.current = today;
    if (!data.connected || !data.sync_interval) return;
    if (dayChanged) sync();
    const timer = setInterval(sync,data.sync_interval * 60000);
    return () => clearInterval(timer);
  }, [sync,data.connected,data.sync_interval,today]);

  async function disconnect() {
    if (running.current) return;
    running.current = true;
    try {
      if (!await ask({
        title: t("Outlook 연동을 해제할까요?"), danger: true, accept: t("연동 해제"),
        detail: t("Moment의 Outlook 일정과 메모, 설정, 완료 기록이 모두 삭제되며 백업으로 복구할 수 없습니다. Outlook 원본은 유지됩니다."),
      })) return;
    } finally { running.current = false; }
    try { setData(bridge.disconnectOutlook()); setError(''); }
    catch { setError(t("연동을 해제하지 못했습니다. 다시 시도하세요.")); }
  }
  function interval(minutes) {
    try { setData(bridge.outlookInterval(minutes)); setError(''); }
    catch { setError(t("동기화 주기를 저장하지 못했습니다.")); }
  }
  function edit(event) {
    try { setData(bridge.editOutlook(event)); return true; }
    catch { notify(t("Outlook 일정 설정을 저장하지 못했습니다. 일정을 다시 확인하세요.")); return false; }
  }
  const events = useMemo(() => outlookWindowEvents(data.events,today),[data.events,today]);
  return { ...data, events, refresh:()=>setData(bridge.outlook()), restoring, available:!!bridge?.syncOutlook, syncing, sync, error, disconnect, interval, edit };
}
