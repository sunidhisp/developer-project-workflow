import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { NEW_TASK_EVENT, useHotkeys } from '../../hooks/useHotkeys';
import Avatar from '../ui/Avatar';
import { CloseIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon } from '../ui/Icons';
import CommandPalette from './CommandPalette';
import ShortcutsModal from './ShortcutsModal';

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-lg font-extrabold text-ink">
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-cobalt text-on-cobalt" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M4 6h10M4 12h16M4 18h7" /></svg>
      </span>
      DevFlow
    </Link>
  );
}

function NavItems({ onNavigate, vertical = false }) {
  const { isAdmin } = useAuth();
  const items = [
    { to: '/', label: 'Dashboard', end: true },
    { to: '/projects', label: 'Projects' },
    { to: '/my-tasks', label: 'My tasks' },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ];
  return (
    <nav aria-label="Main" className={vertical ? 'flex flex-col gap-1' : 'hidden items-center gap-1 md:flex'}>
      {items.map(({ to, label, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `rounded-full px-4 py-2 text-sm transition-colors ${
              isActive ? 'bg-cobalt-tint font-semibold text-cobalt-dark' : 'font-medium text-ink-soft hover:bg-ink/5 hover:text-ink'}`}
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function UserMenu({ onShowShortcuts }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const prefs = usePreferences();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm hover:bg-ink/5 min-h-[44px]"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar user={user} size="md" />
        <span className="hidden font-medium sm:inline">{user?.fullName}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-rule bg-sheet py-1 shadow-lift">
          <p className="truncate px-3 py-2 text-xs text-ink-soft">Signed in as @{user?.username}</p>
          <Link role="menuitem" to="/profile" onClick={() => setOpen(false)} className="block px-3 py-2 text-sm hover:bg-paper">
            Profile
          </Link>
          <button role="menuitem" type="button" onClick={() => { setOpen(false); onShowShortcuts(); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-paper">
            Keyboard shortcuts
          </button>
          <button role="menuitem" type="button" onClick={prefs.toggleDensity} className="block w-full px-3 py-2 text-left text-sm hover:bg-paper">
            {prefs.density === 'compact' ? 'Density: compact (switch to comfortable)' : 'Density: comfortable (switch to compact)'}
          </button>
          <button role="menuitem" type="button" onClick={handleLogout} className="block w-full px-3 py-2 text-left text-sm hover:bg-paper">
            Log out
          </button>
        </div>
      )}
    </div>
  );
}


export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const prefs = usePreferences();
  const projectMatch = useMatch('/projects/:projectId/*');
  const projectId = projectMatch?.params.projectId;
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const showHelp = useCallback(() => { setPaletteOpen(false); setHelpOpen(true); }, []);
  const handlers = useMemo(() => ({
    palette: () => setPaletteOpen(true),
    help: () => setHelpOpen(true),
    search: () => document.querySelector('input[type="search"]')?.focus(),
    newTask: projectId ? () => window.dispatchEvent(new CustomEvent(NEW_TASK_EVENT, { detail: 'TASK' })) : null,
    newBug: projectId ? () => window.dispatchEvent(new CustomEvent(NEW_TASK_EVENT, { detail: 'BUG' })) : null,
    go: (k) => {
      const target = { d: '/', p: '/projects', m: '/my-tasks' }[k];
      if (target) navigate(target);
      return !!target;
    },
  }), [projectId, navigate]);
  useHotkeys(handlers);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-full focus:bg-cobalt focus:px-4 focus:py-2 focus:text-on-cobalt">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-rule bg-sheet/95 px-4 backdrop-blur sm:px-8">
        <div className="flex items-center gap-6">
          <button type="button" className="btn-ghost -ml-2 h-11 w-11 p-0 md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <MenuIcon />
          </button>
          <Logo />
          <NavItems />
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden h-10 items-center gap-2 rounded-full border border-rule bg-paper px-3 text-sm text-ink-soft hover:border-ink-faint sm:flex"
            aria-label="Open command palette"
          >
            <SearchIcon /> Search or jump to… <kbd>Ctrl K</kbd>
          </button>
          <button type="button" onClick={() => setPaletteOpen(true)} className="btn-ghost h-11 w-11 p-0 sm:hidden" aria-label="Open command palette">
            <SearchIcon />
          </button>
          <button
            type="button"
            onClick={prefs.toggleTheme}
            className="btn-ghost h-11 w-11 p-0"
            aria-label={prefs.resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {prefs.resolvedTheme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <UserMenu onShowShortcuts={showHelp} />
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="relative flex h-full w-72 flex-col gap-6 bg-sheet px-4 py-5 shadow-lift" aria-label="Menu">
            <div className="flex items-center justify-between">
              <Logo />
              <button type="button" className="btn-ghost h-11 w-11 p-0" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <CloseIcon />
              </button>
            </div>
            <NavItems vertical onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <main id="main" className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8">
        <Outlet />
      </main>

      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} projectId={projectId} onShowShortcuts={showHelp} />}
      {helpOpen && <ShortcutsModal onClose={() => setHelpOpen(false)} />}
    </div>
  );
}
