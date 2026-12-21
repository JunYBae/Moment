import { useCallback, useRef, useState } from 'react';
import { storage, read, saveCollection } from '../../shared/storage.js';
import { STORAGE_KEYS } from '../../shared/storageKeys.mjs';
import { deletePageTree, loadNotionPages } from './notionPages.mjs';

const HISTORY_LIMIT = 30;
const EDIT_GROUP_MS = 1000;

export default function useNotionWorkspace() {
  const [pages, setPages] = useState(() => storage.pageList?.() ?? loadNotionPages(read(STORAGE_KEYS.notionPages, [])));
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef(pages);
  const past = useRef([]);
  const future = useRef([]);
  const edit = useRef(null);

  const persist = useCallback((next) => {
    try {
      saveCollection(STORAGE_KEYS.notionPages, next);
      setSaveFailed(false);
      return true;
    } catch {
      setSaveFailed(true);
      return false;
    }
  }, []);

  const save = useCallback((next = latest.current) => {
    latest.current = next;
    setPages(next);
    persist(next);
  }, [persist]);

  function deletePage(id) {
    const previous = latest.current;
    const next = deletePageTree(previous, id);
    if (next === previous || !persist(next)) return false;

    latest.current = next;
    past.current = [previous];
    future.current = [];
    edit.current = null;
    setPages(next);
    return true;
  }

  const commit = useCallback((update, group) => {
    const previous = latest.current;
    const next = update(previous);
    if (next === previous) return;
    const now = Date.now();
    if (!group || edit.current?.group !== group || now - edit.current.time > EDIT_GROUP_MS) {
      past.current = [...past.current.slice(1 - HISTORY_LIMIT), previous];
    }
    edit.current = group ? { group, time: now } : null;
    future.current = [];
    save(next);
  }, [save]);

  function undo() {
    const previous = past.current.pop();
    if (!previous) return;
    future.current.push(latest.current);
    edit.current = null;
    save(previous);
  }

  function redo() {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(latest.current);
    edit.current = null;
    save(next);
  }

  return { pages, commit, deletePage, saveFailed, retry: () => save(), undo, redo,
    canUndo: past.current.length > 0, canRedo: future.current.length > 0 };
}
