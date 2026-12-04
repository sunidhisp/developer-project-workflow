import { useEffect } from 'react';

export const NEW_TASK_EVENT = 'devflow:new-task';

function isTyping(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/**
 * Global shortcuts. Single keys are ignored while typing in a field or when a modifier is held,
 * and "g" starts a two-key chord (g then p / d / m) that expires after 1.2 s.
 * handlers: { palette, help, newTask, newBug, search, go(letter) }
 */
export function useHotkeys(handlers, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    let chordTimer = null;
    let chord = false;
    const clear = () => { chord = false; clearTimeout(chordTimer); };

    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handlers.palette?.();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      if (chord) {
        const done = handlers.go?.(e.key.toLowerCase());
        clear();
        if (done) e.preventDefault();
        return;
      }
      switch (e.key) {
        case 'g': chord = true; chordTimer = setTimeout(clear, 1200); break;
        case '?': e.preventDefault(); handlers.help?.(); break;
        case '/': e.preventDefault(); handlers.search?.(); break;
        case 'c': if (handlers.newTask) { e.preventDefault(); handlers.newTask(); } break;
        case 'b': if (handlers.newBug) { e.preventDefault(); handlers.newBug(); } break;
        default:
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); clearTimeout(chordTimer); };
  }, [handlers, enabled]);
}
