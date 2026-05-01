import { useSyncExternalStore } from 'react';

// Subscribes to a CSS media query. Used to switch between the inline
// filter bar (>= md) and the bottom-sheet filter (< md), as well as to
// detect coarse pointers / hover capability for tests.
// web-frontend.md §Responsive Design.

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return () => undefined;
      }
      const mql = window.matchMedia(query);
      mql.addEventListener?.('change', listener);
      return () => {
        mql.removeEventListener?.('change', listener);
      };
    },
    () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
      return window.matchMedia(query).matches;
    },
    () => false,
  );
}
