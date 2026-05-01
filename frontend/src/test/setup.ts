// Vitest setup: registers jest-dom matchers, starts MSW, polyfills matchMedia.
// web-frontend.md §Tests.
import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { server } from './msw/server';

// jsdom routes fetch through Node's undici, which rejects relative URLs.
// The frontend always issues '/api/v1/...' requests, so we wrap fetch to
// resolve relative paths against a stable test origin used by the MSW
// handlers in src/test/msw/handlers.ts.
const TEST_ORIGIN = 'http://localhost';
const originalFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  if (typeof input === 'string' && input.startsWith('/')) {
    return originalFetch(TEST_ORIGIN + input, init);
  }
  if (input instanceof URL) return originalFetch(input, init);
  if (typeof input === 'string') return originalFetch(input, init);
  return originalFetch(input as Request, init);
}) as typeof fetch;

// MSW lifecycle.
beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// jsdom does not implement matchMedia.
type MediaQueryListListener = (event: MediaQueryListEvent) => void;
interface MockMediaQueryList {
  matches: boolean;
  media: string;
  onchange: null;
  addListener: (listener: MediaQueryListListener) => void;
  removeListener: (listener: MediaQueryListListener) => void;
  addEventListener: (type: 'change', listener: MediaQueryListListener) => void;
  removeEventListener: (type: 'change', listener: MediaQueryListListener) => void;
  dispatchEvent: (event: Event) => boolean;
}

const mediaQueryListeners = new Map<string, Set<MediaQueryListListener>>();
const mediaQueryMatches = new Map<string, boolean>();

function getOrCreateListenerSet(query: string): Set<MediaQueryListListener> {
  let set = mediaQueryListeners.get(query);
  if (!set) {
    set = new Set();
    mediaQueryListeners.set(query, set);
  }
  return set;
}

function buildMockMql(query: string): MockMediaQueryList {
  return {
    matches: mediaQueryMatches.get(query) ?? false,
    media: query,
    onchange: null,
    addListener(listener) {
      getOrCreateListenerSet(query).add(listener);
    },
    removeListener(listener) {
      getOrCreateListenerSet(query).delete(listener);
    },
    addEventListener(_type, listener) {
      getOrCreateListenerSet(query).add(listener);
    },
    removeEventListener(_type, listener) {
      getOrCreateListenerSet(query).delete(listener);
    },
    dispatchEvent: () => false,
  };
}

if (!('matchMedia' in window) || typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => buildMockMql(query),
  });
}

// Node 25 exposes an experimental `localStorage` global that lacks setItem
// when no --localstorage-file is provided. jsdom's Storage implementation
// is therefore unusable through the global. Replace it with a tiny polyfill
// for tests so component code can call window.localStorage.setItem freely.
function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return map.size;
    },
    clear: () => {
      map.clear();
    },
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
  };
  return storage;
}

if (typeof window.localStorage?.setItem !== 'function') {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    writable: true,
    value: makeMemoryStorage(),
  });
}
if (typeof globalThis.localStorage?.setItem !== 'function') {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: window.localStorage,
  });
}

export function setMediaQuery(query: string, matches: boolean): void {
  mediaQueryMatches.set(query, matches);
  const listeners = mediaQueryListeners.get(query);
  if (listeners) {
    const event = { matches, media: query } as MediaQueryListEvent;
    listeners.forEach((l) => l(event));
  }
}

export function resetMediaQueries(): void {
  mediaQueryMatches.clear();
  mediaQueryListeners.clear();
}

afterEach(() => {
  resetMediaQueries();
  // Reset stored theme between tests.
  try {
    if (typeof window.localStorage?.clear === 'function') {
      window.localStorage.clear();
    }
  } catch {
    /* noop */
  }
  document.documentElement.classList.remove('dark');
  vi.restoreAllMocks();
});
