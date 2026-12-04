import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// Per-browser UI preferences (theme + density). Stored in localStorage as a convenience only;
// every read/write is guarded because storage can be blocked (private mode, strict settings).
const KEY = 'devflow.prefs';
const PreferencesContext = createContext(null);

function readStored() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) || '{}');
    return {
      theme: ['light', 'dark', 'system'].includes(parsed.theme) ? parsed.theme : 'system',
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
    };
  } catch {
    return { theme: 'system', density: 'comfortable' };
  }
}

function systemPrefersDark() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Applies the stored preferences to <html> before React renders, to avoid a light flash. */
export function applyInitialPreferences() {
  const { theme, density } = readStored();
  const dark = theme === 'dark' || (theme === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.dataset.density = density;
}

export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(readStored);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const resolvedTheme = prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    document.documentElement.dataset.density = prefs.density;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable: preferences just won't persist */
    }
  }, [prefs, resolvedTheme]);

  const setTheme = useCallback((theme) => setPrefs((p) => ({ ...p, theme })), []);
  const setDensity = useCallback((density) => setPrefs((p) => ({ ...p, density })), []);
  const toggleTheme = useCallback(
    () => setPrefs((p) => ({ ...p, theme: resolvedTheme === 'dark' ? 'light' : 'dark' })),
    [resolvedTheme],
  );
  const toggleDensity = useCallback(
    () => setPrefs((p) => ({ ...p, density: p.density === 'compact' ? 'comfortable' : 'compact' })),
    [],
  );

  const value = useMemo(
    () => ({ ...prefs, resolvedTheme, setTheme, setDensity, toggleTheme, toggleDensity }),
    [prefs, resolvedTheme, setTheme, setDensity, toggleTheme, toggleDensity],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

const FALLBACK = {
  theme: 'system', density: 'comfortable', resolvedTheme: 'light',
  setTheme: () => {}, setDensity: () => {}, toggleTheme: () => {}, toggleDensity: () => {},
};

/** Works outside the provider too (tests render components in isolation). */
export function usePreferences() {
  return useContext(PreferencesContext) ?? FALLBACK;
}
