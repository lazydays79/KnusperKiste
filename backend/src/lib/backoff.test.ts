import { describe, expect, it } from 'vitest';

import { computeBackoffMs } from './backoff.js';

/**
 * backend.md §Verhalten bei Nichterreichbarkeit der Datenbank:
 *  Beim Start: Retry-Schleife mit Exponential Backoff,
 *  beginnend bei 1 s und gedeckelt bei 60 s.
 *  Im Betrieb: Reconnects mit derselben Backoff-Strategie
 *  (1 s, 2 s, 4 s, …, max. 60 s).
 */
describe('computeBackoffMs — exponential backoff with 60s cap', () => {
  it('starts at 1 s for the first attempt', () => {
    expect(computeBackoffMs(1)).toBe(1_000);
  });

  it('doubles each subsequent attempt', () => {
    expect(computeBackoffMs(2)).toBe(2_000);
    expect(computeBackoffMs(3)).toBe(4_000);
    expect(computeBackoffMs(4)).toBe(8_000);
    expect(computeBackoffMs(5)).toBe(16_000);
    expect(computeBackoffMs(6)).toBe(32_000);
  });

  it('caps at 60 s once the doubling exceeds it', () => {
    expect(computeBackoffMs(7)).toBe(60_000);
    expect(computeBackoffMs(99)).toBe(60_000);
    expect(computeBackoffMs(99_999)).toBe(60_000);
  });

  it('treats values < 1 as the first attempt', () => {
    expect(computeBackoffMs(0)).toBe(1_000);
    expect(computeBackoffMs(-5)).toBe(1_000);
  });

  it('honours custom base and cap (used by tests)', () => {
    expect(computeBackoffMs(1, 100, 800)).toBe(100);
    expect(computeBackoffMs(2, 100, 800)).toBe(200);
    expect(computeBackoffMs(10, 100, 800)).toBe(800);
  });
});
