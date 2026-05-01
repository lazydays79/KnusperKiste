import { useCallback, useEffect, useSyncExternalStore } from 'react';

// web-frontend.md §Dark-Mode-Verhalten.
// Theme = stored user preference; appliedTheme = the actually applied
// scheme after resolving 'system' against the OS preference.

export type Theme = 'light' | 'dark' | 'system';
export type AppliedTheme = 'light' | 'dark';
export const STORAGE_KEY = 'kk-theme';

const VALID: ReadonlyArray<Theme> = ['light', 'dark', 'system'];

export function isTheme(value: string | null): value is Theme {
  return value !== null && (VALID as readonly string[]).includes(value);
}

function getStoredTheme(): Theme {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return isTheme(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  return Boolean(mql && mql.matches);
}

export function resolveAppliedTheme(theme: Theme): AppliedTheme {
  if (theme === 'system') return getSystemPrefersDark() ? 'dark' : 'light';
  return theme;
}

export function applyAppliedTheme(applied: AppliedTheme): void {
  const root = document.documentElement;
  if (applied === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

// External store: a tiny pubsub so the hook re-renders on storage change
// or on system colour-scheme change while the user has 'system' selected.
type Listener = () => void;
const listeners = new Set<Listener>();
function emit() {
  listeners.forEach((l) => l());
}

export function setTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* storage may be disabled */
  }
  emit();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  let mql: MediaQueryList | null = null;
  const onSystemChange = () => emit();
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mql = window.matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener?.('change', onSystemChange);
  }
  return () => {
    listeners.delete(listener);
    mql?.removeEventListener?.('change', onSystemChange);
  };
}

interface ThemeSnapshot {
  readonly theme: Theme;
  readonly applied: AppliedTheme;
}

// Snapshot caching: useSyncExternalStore requires a stable snapshot
// reference between calls when nothing changed. We cache the last
// snapshot and return it unless either the stored theme or the resolved
// applied theme actually changed.
let cachedSnapshot: ThemeSnapshot | null = null;

function getSnapshot(): ThemeSnapshot {
  const theme = getStoredTheme();
  const applied = resolveAppliedTheme(theme);
  if (
    cachedSnapshot &&
    cachedSnapshot.theme === theme &&
    cachedSnapshot.applied === applied
  ) {
    return cachedSnapshot;
  }
  cachedSnapshot = { theme, applied };
  return cachedSnapshot;
}

export const SERVER_SNAPSHOT: ThemeSnapshot = Object.freeze({ theme: 'system', applied: 'light' });
export function getServerSnapshot(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

export interface UseThemeResult {
  readonly theme: Theme;
  readonly appliedTheme: AppliedTheme;
  readonly setTheme: (theme: Theme) => void;
  readonly cycleTheme: () => void;
}

const NEXT: Readonly<Record<Theme, Theme>> = Object.freeze({
  light: 'dark',
  dark: 'system',
  system: 'light',
});

export function useTheme(): UseThemeResult {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    applyAppliedTheme(snapshot.applied);
  }, [snapshot.applied]);

  const cycleTheme = useCallback(() => {
    setTheme(NEXT[getStoredTheme()]);
  }, []);

  return {
    theme: snapshot.theme,
    appliedTheme: snapshot.applied,
    setTheme,
    cycleTheme,
  };
}
