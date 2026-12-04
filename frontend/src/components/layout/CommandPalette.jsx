import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectsApi } from '../../api/projects';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { NEW_TASK_EVENT } from '../../hooks/useHotkeys';
import { SearchIcon } from '../ui/Icons';

/** Ctrl/⌘+K launcher: jump to pages and projects, or run quick actions. Fully keyboard driven. */
export default function CommandPalette({ onClose, projectId, onShowShortcuts }) {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const prefs = usePreferences();
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    let live = true;
    projectsApi.list(false).then((p) => live && setProjects(Array.isArray(p) ? p : [])).catch(() => {});
    return () => { live = false; };
  }, []);

  const items = useMemo(() => {
    const go = (to) => () => navigate(to);
    const list = [
      { id: 'dash', group: 'Go to', label: 'Dashboard', hint: 'G D', run: go('/') },
      { id: 'proj', group: 'Go to', label: 'Projects', hint: 'G P', run: go('/projects') },
      { id: 'mine', group: 'Go to', label: 'My tasks', hint: 'G M', run: go('/my-tasks') },
      { id: 'prof', group: 'Go to', label: 'Profile', run: go('/profile') },
      ...(isAdmin ? [{ id: 'admin', group: 'Go to', label: 'Admin', run: go('/admin') }] : []),
      ...(projectId ? [
        { id: 'new-task', group: 'Actions', label: 'New task in this project', hint: 'C',
          run: () => window.dispatchEvent(new CustomEvent(NEW_TASK_EVENT, { detail: 'TASK' })) },
        { id: 'new-bug', group: 'Actions', label: 'Report a bug in this project', hint: 'B',
          run: () => window.dispatchEvent(new CustomEvent(NEW_TASK_EVENT, { detail: 'BUG' })) },
        { id: 'pb', group: 'This project', label: 'Board', run: go(`/projects/${projectId}/board`) },
        { id: 'pl', group: 'This project', label: 'List', run: go(`/projects/${projectId}/list`) },
        { id: 'pa', group: 'This project', label: 'Activity', run: go(`/projects/${projectId}/activity`) },
      ] : []),
      { id: 'theme', group: 'Preferences', label: prefs.resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode', run: prefs.toggleTheme },
      { id: 'density', group: 'Preferences', label: prefs.density === 'compact' ? 'Use comfortable density' : 'Use compact density', run: prefs.toggleDensity },
      { id: 'keys', group: 'Help', label: 'Keyboard shortcuts', hint: '?', run: onShowShortcuts },
      ...projects.map((p) => ({ id: `p${p.id}`, group: 'Projects', label: p.name, run: go(`/projects/${p.id}`) })),
    ];
    const q = query.trim().toLowerCase();
    return q ? list.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)) : list;
  }, [query, projects, projectId, isAdmin, prefs, navigate, onShowShortcuts]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  const choose = (item) => {
    onClose();
    item?.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(items[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'Tab') { e.preventDefault(); } // keep focus in the dialog
  };

  let lastGroup = null;
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/40 px-4 pt-[12vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-rule bg-sheet shadow-lift"
      >
        <div className="flex items-center gap-3 border-b border-rule px-4">
          <SearchIcon className="text-ink-soft" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[active] ? `pal-${items[active].id}` : undefined}
            aria-label="Search commands and projects"
            className="h-14 flex-1 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 text-base text-ink placeholder:text-ink-faint focus:outline-none"
            placeholder="Type a command or project name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd>Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" ref={listRef} className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-soft">No matches for “{query}”.</li>}
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <li key={item.id} role="presentation">
                {header && <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">{header}</p>}
                <div
                  id={`pal-${item.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(item)}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl px-3 text-sm ${
                    i === active ? 'bg-cobalt-tint text-cobalt-dark' : 'text-ink'}`}
                >
                  <span>{item.label}</span>
                  {item.hint && <span className="flex gap-1">{item.hint.split(' ').map((k) => <kbd key={k}>{k}</kbd>)}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
