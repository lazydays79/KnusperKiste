import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMediaQuery } from './useMediaQuery';
import { setMediaQuery } from '../test/setup';

describe('useMediaQuery', () => {
  it('returns false initially when nothing matches', () => {
    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'));
    expect(result.current).toBe(false);
  });
  it('updates on media query change', () => {
    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'));
    act(() => setMediaQuery('(min-width: 768px)', true));
    expect(result.current).toBe(true);
  });
  it('falls back to false when matchMedia is unavailable', () => {
    const original = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: undefined as unknown as typeof window.matchMedia,
    });
    try {
      const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'));
      expect(result.current).toBe(false);
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: original,
      });
    }
    // Suppress unused vi warning when no spies were created.
    expect(typeof vi).toBe('object');
  });
});
