import { t } from '../../shared/i18n.mjs';
﻿import { useLayoutEffect, useRef, useState } from 'react';
import { createCodeBlockSpec } from '@blocknote/core';
import { codeBlockOptions } from '@blocknote/code-block';
import { blockText } from './notionContent.mjs';

const languages = Object.entries(codeBlockOptions.supportedLanguages);
const labels = new Map(languages.map(([id, info]) => [id, id === 'text' ? '일반 텍스트' : info.name]));
const labelFor = id => t(labels.get(id));
const aliases = new Map(languages.flatMap(([id, info]) =>
  [id, info.name, ...info.aliases].map(alias => [alias.toLowerCase(), id])));

// Keep markdown aliases and older language names readable even when a grammar is unavailable.
function resolve(language) {
  return aliases.get(String(language || '').trim().toLowerCase()) || 'text';
}

const spec = createCodeBlockSpec({ ...codeBlockOptions, defaultLanguage:'text' });
export const codeBlock = {
  ...spec,
  implementation: {
    ...spec.implementation,
    meta: { ...spec.implementation.meta, highlight: block => resolve(block.props.language) },
    render(block, editor) {
      const language = block.props.language;
      const view = spec.implementation.render.call(this, {
        ...block, props:{...block.props, language:resolve(language)},
      }, editor);
      // Keep the chooser outside the editable text. Its dialog lives outside ProseMirror.
      const select = view.dom.querySelector('select');
      if (select) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'code-language-trigger';
        button.dataset.codeId = block.id;
        button.textContent = (labelFor(resolve(language)) || language) + '  ▾';
        button.setAttribute('aria-label', (t("코드 언어 선택 ·") + " ") + button.textContent);
        button.setAttribute('aria-haspopup','dialog');
        select.replaceWith(button);
      }
      return view;
    },
  },
};

function suggestLanguage(block) {
  const text = blockText(block).trim().slice(0, 8000);
  const rules = [
    ['cpp', /#include\s*<(?:iostream|vector|string)>|\bstd::|\btemplate\s*</],
    ['c', /^\s*#(?:include|define)\b|\b(?:uint\d+_t|typedef\s+struct|printf\s*\()/m],
    ['csharp', /using System|\bConsole\.Write|\bnamespace\s+\w+/],
    ['python', /^(?:\s*(?:async )?def\s+\w+\s*\(|from [\w.]+ import |\s*print\s*\()/m],
    ['java', /public (?:static void main|class )|System\.out\./],
    ['rust', /\bfn\s+\w+\(|\bimpl\s+\w+|println!/],
    ['sql', /^(?:select\b[\s\S]*\bfrom\b|insert into|create table|update\b.*\bset\b)/i],
    ['html', /^<(?:!doctype html|html|div|section|body|head|p\b)/i],
    ['shellscript', /^#!.*\b(?:bash|sh|zsh)\b|^\s*(?:echo|export)\s+/m],
    ['json', /^\{\s*"[^"]+"\s*:/],
    ['typescript', /\binterface\s+\w+\s*\{|:\s*(?:string|number|boolean)\b/],
    ['javascript', /\b(?:let|const|var|function)\s+\w+|console\.log\(/],
  ];
  return rules.find(([,pattern])=>pattern.test(text))?.[0];
}

export function CodeLanguageDialog({ editor, block, close }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState('');
  const selected = resolve(block.props.language);
  const suggested = suggestLanguage(block);
  const filter = query.trim().toLowerCase();
  const matches = languages.filter(([id,info]) =>
    [id, labelFor(id), info.name, ...info.aliases].some(v => v.toLowerCase().includes(filter)));
  matches.sort(([a],[b]) => {
    const rank = id => filter ? Number(id !== aliases.get(filter)) : id === suggested ? 0 : id === selected ? 1 : 2;
    return rank(a) - rank(b);
  });
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    el.querySelector('input').focus();
    return () => el.close();
  }, []);
  function choose(language) {
    if (editor.isEditable && editor.getBlock(block.id)?.type === 'codeBlock') {
      editor.updateBlock(block.id,{props:{language}});
    }
    close();
  }
  return <dialog ref={dialog} className="code-language-dialog" aria-label={t("코드 언어 선택")}
    onCancel={close} onClick={e=>{if(e.target===e.currentTarget) close()}}>
    <div>
      <header><strong>{t("코드 언어 선택")}</strong><button type="button" aria-label={t("닫기")} onClick={close}>×</button></header>
      <input type="search" aria-label={t("언어 검색")} placeholder={t("언어 검색 (예: C++, Python, JS)")} value={query}
        onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
          if (e.key==='Enter' && !e.nativeEvent.isComposing && matches.length) {
            e.preventDefault();
            choose(matches[0][0]);
          }
        }}/>
      <div className="code-language-options">
        {matches.map(([id])=><button key={id} type="button" aria-pressed={id===selected} onClick={()=>choose(id)}>
          {labelFor(id)}<span>{id===selected?t("✓ 선택됨"):id===suggested?t("추천"):''}</span>
        </button>)}
        {!matches.length && <p>{t("일치하는 언어가 없습니다.")}</p>}
      </div>
    </div>
  </dialog>;
}
