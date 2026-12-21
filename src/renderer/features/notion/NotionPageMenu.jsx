import { t } from '../../shared/i18n.mjs';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../../components/Icon.jsx';
import { pageTitle } from './notionPages.mjs';

const VIEWPORT_MARGIN = 8;

export default function NotionPageMenu({ page, x, y, onClose, actions }) {
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(VIEWPORT_MARGIN, Math.min(x, window.innerWidth - width - VIEWPORT_MARGIN))}px`;
    menu.style.top = `${Math.max(VIEWPORT_MARGIN, Math.min(y, window.innerHeight - height - VIEWPORT_MARGIN))}px`;
    menu.querySelector('[role="menuitem"]')?.focus({ preventScroll: true });
  }, [x, y]);

  useEffect(() => {
    function closeOutside(event) {
      if (!(event.target instanceof Node) || !menuRef.current?.contains(event.target)) onClose();
    }
    window.addEventListener('pointerdown', closeOutside, true);
    window.addEventListener('scroll', closeOutside, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('pointerdown', closeOutside, true);
      window.removeEventListener('scroll', closeOutside, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose(true);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = [...event.currentTarget.querySelectorAll('[role="menuitem"]')];
    const current = items.indexOf(document.activeElement);
    if (event.key === 'Home') items[0]?.focus();
    else if (event.key === 'End') items.at(-1)?.focus();
    else {
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      items[(current + offset + items.length) % items.length]?.focus();
    }
  }

  const title = pageTitle(page);
  const items = [
    { label: t("페이지 열기"), icon: 'right', action: actions.open, restoreFocus: true },
    { label: t("이름 변경"), icon: 'edit', action: actions.rename },
    { label: page.favorite ? t("즐겨찾기에서 제거") : t("즐겨찾기에 추가"), icon: 'star', action: actions.favorite, restoreFocus: true },
    { label: t("페이지 복제"), icon: 'copy', action: actions.copy, restoreFocus: true },
    { label: t("삭제"), icon: 'trash', action: actions.delete, destructive: true },
  ];

  return createPortal(
    <div ref={menuRef} className="notion-page-menu notion-menu-items" role="menu" aria-label={t("{} 페이지 옵션", title)}
      onKeyDown={handleKeyDown} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onClose();
      }} onContextMenu={(event) => event.preventDefault()}>
      <div className="notion-page-menu-title" aria-hidden="true" title={title}>{title}</div>
      {items.map(({ label, icon, action, restoreFocus, destructive }) => (
        <button type="button" role="menuitem" tabIndex={-1} key={label}
          className={destructive ? 'notion-menu-delete' : undefined} onClick={() => {
            onClose(restoreFocus);
            action(page.id);
          }}>
          <Icon name={icon} size={15} />{label}
        </button>
      ))}
    </div>,
    document.body,
  );
}
