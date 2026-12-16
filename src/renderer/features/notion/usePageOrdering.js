import { useEffect, useRef } from 'react';

const HOLD_MS = 320;
const rowSelector = '.notion-tree-row > .notion-page-item > .notion-page-link';

export default function usePageOrdering(enabled, reorder) {
  const root = useRef(null);
  useEffect(() => {
    const section = root.current;
    if (!enabled || !section) return;
    const scroller = section.closest('.notion-page-groups');
    const listeners = new AbortController();
    const { signal } = listeners;
    let drag;
    let suppressClick = false;

    function mark(target, after) {
      if (drag.target === target && drag.after === after) return;
      drag.target?.removeAttribute('data-insert');
      drag.target = target;
      drag.after = after;
      if (target) target.dataset.insert = after ? 'after' : 'before';
    }

    function locate() {
      const { x, y, source } = drag;
      const bounds = scroller.getBoundingClientRect();
      if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
        mark(null);
        return 0;
      }
      // A sibling's bounds include its expanded subtree. Search only this level.
      const { items } = drag;
      let first = 0;
      let last = items.length - 1;
      while (first < last) {
        const mid = (first + last) >> 1;
        if (items[mid].getBoundingClientRect().bottom < y) first = mid + 1;
        else last = mid;
      }
      const target = items[first];
      const box = target.getBoundingClientRect();
      mark(target === source ? null : target, y > box.top + box.height / 2);
      return y < bounds.top + 28 ? -7 : y > bounds.bottom - 28 ? 7 : 0;
    }

    function scroll() {
      if (!drag?.held) return;
      if (!drag.source.isConnected) return cancel();
      const speed = locate();
      if (!speed) return;
      const previous = scroller.scrollTop;
      scroller.scrollTop += speed;
      if (scroller.scrollTop !== previous) drag.frame = requestAnimationFrame(scroll);
    }

    function hold() {
      if (!drag || drag.held) return;
      drag.held = true;
      suppressClick = true;
      drag.source.setAttribute('data-moving', '');
      section.classList.add('ordering');
      scroll();
    }

    function cancel() {
      if (!drag) return;
      clearTimeout(drag.timer);
      cancelAnimationFrame(drag.frame);
      mark(null);
      drag.source.removeAttribute('data-moving');
      section.classList.remove('ordering');
      const { button, pointerId } = drag;
      drag = null;
      if (button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
    }

    section.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      cancel();
      suppressClick = false;
      const button = event.target.closest(rowSelector);
      if (!button) return;
      const source = button.closest('li');
      const items = source.parentElement.querySelectorAll(':scope > li[data-page-id]');
      if (items.length < 2) return;
      const { pointerId, clientX:x, clientY:y } = event;
      button.setPointerCapture(pointerId);
      drag = { button, pointerId, source, items, x, y, startY:y, timer:setTimeout(hold, HOLD_MS) };
    }, { signal });

    section.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.pointerId) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (drag.held) {
        cancelAnimationFrame(drag.frame);
        drag.frame = requestAnimationFrame(scroll);
      } else if (Math.abs(drag.y - drag.startY) > 7) {
        if (event.pointerType === 'touch') cancel();
        else hold();
      }
    }, { signal });
    scroller.addEventListener('scroll', () => {
      if (drag?.held) locate();
    }, { signal });
    section.addEventListener('touchmove', event => {
      if (drag?.held && event.cancelable) event.preventDefault();
    }, { signal, passive:false });
    section.addEventListener('pointerup', event => {
      if (event.pointerId !== drag?.pointerId) return;
      if (drag.held) {
        drag.x = event.clientX;
        drag.y = event.clientY;
        locate();
      }
      const { source, target, after } = drag;
      cancel();
      if (target) reorder(source.dataset.pageId, target.dataset.pageId, after);
    }, { signal });
    section.addEventListener('click', event => {
      if (suppressClick && event.detail) {
        event.preventDefault();
        event.stopPropagation();
        suppressClick = false;
      }
    }, { signal, capture:true });
    section.addEventListener('contextmenu', event => {
      if (drag?.held) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, { signal, capture:true });
    section.addEventListener('pointercancel', cancel, { signal });
    section.addEventListener('lostpointercapture', cancel, { signal });
    window.addEventListener('blur', cancel, { signal });
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') return cancel();
      if (!event.altKey || !['ArrowUp','ArrowDown'].includes(event.key) || drag) return;
      const button = event.target.closest(rowSelector);
      if (!button || !section.contains(button)) return;
      event.preventDefault();
      const source = button.closest('li');
      const down = event.key === 'ArrowDown';
      const target = down ? source.nextElementSibling : source.previousElementSibling;
      if (!target?.hasAttribute('data-page-id')) return;
      reorder(source.dataset.pageId, target.dataset.pageId, down);
      requestAnimationFrame(() => {
        if (!button.isConnected) return;
        button.focus({ preventScroll:true });
        button.scrollIntoView({ block:'nearest' });
      });
    }, { signal });

    return () => { listeners.abort(); cancel(); };
  }, [enabled, reorder]);
  return root;
}
