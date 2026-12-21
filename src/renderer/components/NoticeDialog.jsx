import { t } from '../shared/i18n.mjs';
import React, { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import Icon from './Icon.jsx';

function NoticeDialog({ title, detail, subject, meta, accept, cancel = '취소', icon, danger, finish, onReady }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector(cancel === '취소' ? '.notice-cancel' : '.notice-accept').focus();
    onReady?.(dialog.offsetHeight);
  }, []);

  return (
    <dialog ref={ref} className="notice-dialog" data-danger={danger} role="alertdialog"
      aria-labelledby="notice-title" aria-describedby="notice-detail"
      onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); finish(null); }}>
      <div className="notice-heading">
        <span className="notice-icon">
          {icon ? <Icon name={icon} size={22} /> : <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16h.01" />
          </svg>}
        </span>
        <h2 id="notice-title">{title}</h2>
        <button aria-label={t("닫기")} onClick={() => finish(null)}><Icon name="close" size={16} /></button>
      </div>
      <div id="notice-detail">
        {subject && <div className="notice-subject">
          <Icon name="note" />
          <strong>{subject}</strong>
          {meta && <span>{meta}</span>}
        </div>}
        {detail}
      </div>
      <div className="notice-actions">
        {cancel && <button className="notice-cancel" onClick={() => finish(false)}>{t(cancel)}</button>}
        <button className="notice-accept" onClick={() => finish(true)}>{accept}</button>
      </div>
    </dialog>
  );
}

// Closing is distinct from choosing a secondary action such as skipping a backup.
export function ask(options) {
  if (document.getElementById('notice-host')) return Promise.resolve(null);
  const host = document.createElement('div');
  host.id = 'notice-host';
  document.body.append(host);
  const root = createRoot(host);
  return new Promise(resolve => {
    function finish(result) {
      host.querySelector('dialog').close();
      root.unmount();
      host.remove();
      resolve(result);
    }
    root.render(<NoticeDialog {...options} finish={finish} />);
  });
}

export function notify(detail) {
  return ask({ title: t("확인이 필요합니다"), detail, accept: t("확인"), cancel: null });
}
