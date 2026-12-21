import { t } from '../../shared/i18n.mjs';
import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { isPageEmoji, pageTitle } from './notionPages.mjs';

export const PageIconContext = createContext(null);

const groups = [
  ['문서와 업무', '📝 📚 📌 🗂️ 💼 📅 ✅ 💡 📋 📊 💻 ✏️ 🔖 📎 🗓️ 🎯'],
  ['일상과 취미', '🏠 ☕ 🎧 🎨 📷 ✈️ 🎮 🎸 🍀 🍎 🏃 ⚽ 🎬 🎁 🛍️ 💰'],
  ['표정과 마음', '😊 😎 🥰 🤓 🤔 🥳 😂 😴 💜 ❤️ 💛 💚 💙 👍 🙌 👏'],
  ['자연과 동물', '🌱 🌻 🌷 🌿 🌙 ☀️ 🌈 ❄️ 🐶 🐱 🐻 🦊 🐰 🐳 🦋 🐝'],
  ['기호와 표시', '⭐ ✨ 🔥 🚀 💎 🏆 ⏳ 🔔 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪'],
];

export function PageIcon({ page, size = 16 }) {
  return page.emoji
    ? <span className="note-emoji" style={{ fontSize: size }} aria-hidden="true">{page.emoji}</span>
    : <Icon name={page.database ? 'table' : 'note'} size={size} />;
}

export function PageIconButton({ page, size }) {
  const open = useContext(PageIconContext);
  return <button type="button" className="note-icon-button" title={t("아이콘 변경")}
    aria-label={pageTitle(page) + (" " + t("아이콘 변경"))} aria-haspopup="dialog" onClick={() => open(page.id)}>
    <PageIcon page={page} size={size} />
  </button>;
}

export function PageIconPicker({ page, onClose, onChoose }) {
  const dialog = useRef(null);
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(() => groups.some(([, icons]) => icons.split(' ').includes(page.emoji))
    ? page.emoji : groups[0][1].split(' ')[0]);
  const value = input.trim();
  const valid = isPageEmoji(value);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  function moveFocus(event) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
    if (!step) return;
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const next = buttons[buttons.indexOf(event.target) + step];
    event.preventDefault();
    next?.focus();
  }

  return <dialog className="note-icon-picker" ref={dialog} aria-labelledby="note-icon-heading"
    onCancel={onClose} onKeyDown={event => event.stopPropagation()}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="note-icon-inner">
      <header>
        <PageIcon page={page} size={23} />
        <div><strong id="note-icon-heading">{t("페이지 아이콘")}</strong><small>{pageTitle(page)}</small></div>
        <button type="button" className="icon-button" aria-label={t("닫기")} onClick={onClose}><Icon name="close" /></button>
      </header>
      <form onSubmit={event => { event.preventDefault(); if (valid) onChoose(value); }}>
        <input aria-label={t("이모지 직접 입력")} placeholder={t("이모지 하나를 붙여넣거나 입력하세요")} value={input}
          onChange={event => setInput(event.target.value)} aria-invalid={Boolean(value && !valid)} />
        <button disabled={!valid}>{t("적용")}</button>
      </form>
      {value && !valid && <p role="alert" className="note-icon-error">{t("이모지 한 개만 입력해 주세요.")}</p>}
      <div className="note-emoji-list" onKeyDown={moveFocus}>
        {groups.map(([label, icons]) => <section key={label} aria-label={t(label)}>
          <h3>{t(label)}</h3>
          <div>{icons.split(' ').map(emoji => <button type="button" key={emoji}
            tabIndex={focused === emoji ? 0 : -1} onFocus={() => setFocused(emoji)}
            aria-pressed={page.emoji === emoji} onClick={() => onChoose(emoji)}>{emoji}</button>)}</div>
        </section>)}
      </div>
      <footer><button type="button" disabled={!page.emoji} onClick={() => onChoose(null)}>
        <Icon name={page.database ? 'table' : 'note'} size={15} />{t("기본 아이콘으로 복원")}
      </button></footer>
    </div>
  </dialog>;
}
