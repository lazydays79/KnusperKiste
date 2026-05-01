import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  applyAppliedTheme,
  getServerSnapshot,
  isTheme,
  resolveAppliedTheme,
  SERVER_SNAPSHOT,
  setTheme,
  STORAGE_KEY,
  useTheme,
} from './useTheme';
import { setMediaQuery } from '../test/setup';

describe('useTheme', () => {
  it('isTheme validates allowed values', () => {
    expect(isTheme('light')).toBe(true);
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('system')).toBe(true);
    expect(isTheme('something')).toBe(false);
    expect(isTheme(null)).toBe(false);
  });

  it('resolveAppliedTheme returns explicit theme as-is', () => {
    expect(resolveAppliedTheme('light')).toBe('light');
    expect(resolveAppliedTheme('dark')).toBe('dark');
  });

  it('resolveAppliedTheme falls back to light when matchMedia is absent', () => {
    expect(resolveAppliedTheme('system')).toBe('light');
  });

  it('resolveAppliedTheme honours system preference for dark', () => {
    setMediaQuery('(prefers-color-scheme: dark)', true);
    expect(resolveAppliedTheme('system')).toBe('dark');
  });

  it('applyAppliedTheme toggles the dark class on <html>', () => {
    applyAppliedTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    applyAppliedTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('cycleTheme rotates light -> dark -> system -> light', () => {
    window.localStorage.setItem(STORAGE_KEY, 'light');
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');
    act(() => result.current.cycleTheme());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');
    act(() => result.current.cycleTheme());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('system');
    act(() => result.current.cycleTheme());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
  });

  it('setTheme updates storage and notifies subscribers', () => {
    const { result } = renderHook(() => useTheme());
    act(() => setTheme('dark'));
    expect(result.current.theme).toBe('dark');
  });

  it('falls back to system when localStorage getItem/setItem throw', () => {
    const getSpy = vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const setSpy = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    try {
      const { result } = renderHook(() => useTheme());
      expect(result.current.theme).toBe('system');
      // setTheme must not throw even when storage is unavailable.
      act(() => setTheme('dark'));
    } finally {
      getSpy.mockRestore();
      setSpy.mockRestore();
    }
  });

  it('exposes a stable server snapshot for SSR rendering', () => {
    expect(getServerSnapshot()).toBe(SERVER_SNAPSHOT);
    expect(SERVER_SNAPSHOT.theme).toBe('system');
    expect(SERVER_SNAPSHOT.applied).toBe('light');
  });

  it('reacts to system colour-scheme changes when theme is "system"', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.appliedTheme).toBe('light');
    act(() => setMediaQuery('(prefers-color-scheme: dark)', true));
    expect(result.current.appliedTheme).toBe('dark');
  });
});
