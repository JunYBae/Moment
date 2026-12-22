import { t } from '../../shared/i18n.mjs';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { pageTitle } from '../notion/notionPages.mjs';
import { finderSource } from './finderSearch.mjs';
import FinderWorker from './finder.worker.js?worker&inline';

function useSearch(enabled, events, pages, query, shortcuts) {
  const worker = useRef(null);
  const sequence = useRef(0);
  const [response, setResponse] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    setFailed(false);
    try {
      const instance = new FinderWorker();
      worker.current = instance;
      instance.onerror = () => setFailed(true);
      instance.postMessage({source:finderSource(events, pages, shortcuts)});
    } catch {
      setFailed(true);
    }
    return () => {
      worker.current?.terminate();
      worker.current = null;
    };
  }, [enabled, shortcuts, events, pages]);

  useEffect(() => {
    const instance = worker.current;
    if (!instance || !query) return;
    const id = ++sequence.current;
    instance.onmessage = ({data}) => {
      if (data.id === id) setResponse({query, events, pages, shortcuts, matches:data.matches});
    };
    instance.postMessage({id, query});
    return () => { instance.onmessage = null; };
  }, [enabled, shortcuts, events, pages, query]);

  const current = response?.query === query && response.events === events && response.pages === pages && response.shortcuts === shortcuts;
  return {failed, matches:current ? response.matches : null};
}

const ROW_HEIGHT = 44;
const BUFFER = 6;

function Results({matches, events, pages, shortcuts, select}) {
  const ref = useRef(null);
  const [range, setRange] = useState([0, 20]);
  useLayoutEffect(() => {
    const list = ref.current;
    function update() {
      const start = Math.max(0, Math.floor(list.scrollTop / ROW_HEIGHT) - BUFFER);
      const end = Math.ceil((list.scrollTop + list.clientHeight) / ROW_HEIGHT) + BUFFER;
      setRange(prev => prev[0] === start && prev[1] === end ? prev : [start, end]);
    }
    list.scrollTop = 0;
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', update);
    };
  }, [matches]);

  return <div className="finder-results" ref={ref} role="list" aria-label={t("검색 결과")}>
    <div style={{height:matches.length * ROW_HEIGHT, position:'relative'}}>
      {matches.slice(...range).map((match, offset) => {
        const index = range[0] + offset;
        const page = typeof match === 'number' && match >= events.length ? pages[match - events.length] : null;
        const link = typeof match==='number' ? shortcuts[match-events.length-pages.length] : null;
        const item = typeof match === 'number' ? events[match] : match;
        return <div key={index} role="listitem" aria-posinset={index+1} aria-setsize={matches.length}
          style={{position:'absolute', top:index * ROW_HEIGHT, width:'100%', height:ROW_HEIGHT}}>
          <button className="result" onClick={() => select(match)}>
            <span>{link ? link.name : page ? pageTitle(page) : item.title}</span>
            <small>{link ? t("바로가기") : page ? t("문서") : (item.date || 'TODO') + (item.recurrence ? (" " + t("· 반복")) : '')}</small>
          </button>
        </div>;
      })}
    </div>
  </div>;
}

export default function Finder({shortcuts,openShortcut,quick, events, pages, openPage, openEvent, save, close}) {
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  const query = text.trim();
  const {failed, matches} = useSearch(!quick, events, pages, query, shortcuts);

  function select(match) {
    if (typeof match !== 'number') openEvent(match);
    else if (match < events.length) openEvent(events[match]);
    else if (match>=events.length+pages.length) openShortcut(shortcuts[match-events.length-pages.length]);
    else openPage(pages[match - events.length].id);
    close();
  }

  // Enter can arrive before the worker has answered the current query.
  useEffect(() => {
    if (!submitted || !matches) return;
    setSubmitted(false);
    if (matches.length) select(matches[0]);
  }, [submitted, matches]);

  function submit(event) {
    event.preventDefault();
    if (!query) return;
    if (quick) {
      save(query);
      close();
    } else if (!failed) setSubmitted(true);
  }

  let status = t("전체 기간 · 일정 및 TODO · 문서 제목과 속성 · 바로가기");
  if (quick) status = t("Enter로 TODO에 저장");
  else if (failed) status = t("검색을 시작하지 못했습니다. 창을 닫고 다시 열어 주세요.");
  else if (query) status = matches ? (t("검색 결과") + " ") + matches.length + t("개") : t("검색 중…");

  return <dialog ref={ref} className="finder" onCancel={close} aria-label={quick ? t("빠른 추가") : t("통합 검색")}>
    <form onSubmit={submit}>
      <input autoFocus aria-label={quick ? t("새 할 일") : t("검색어")} placeholder={quick ? t("TODO에 추가할 할 일") : t("일정, 메모, 문서 제목과 속성, 바로가기 검색")}
        value={text} onChange={event => { setSubmitted(false); setText(event.target.value); }} />
      <button className="moment-chip">{quick ? t("추가") : t("열기")}</button>
      <button type="button" className="moment-chip" onClick={close}>{t("닫기")}</button>
    </form>
    <small role="status">{status}</small>
    {!!matches?.length && <Results shortcuts={shortcuts} matches={matches} events={events} pages={pages} select={select} />}
  </dialog>;
}
