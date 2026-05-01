import { describe, expect, it } from 'vitest';
import { formatDuration, formatInteger, formatLastChanged, formatTemperature } from './formatters';

describe('formatters (de-DE)', () => {
  it('formatTemperature appends °C', () => {
    expect(formatTemperature(200)).toBe('200 \u00b0C');
  });
  it('formatDuration appends minutes label', () => {
    expect(formatDuration(18)).toBe('18 Min.');
  });
  it('formatInteger is locale-aware', () => {
    expect(formatInteger(1000)).toBe('1.000');
  });
  it('formatLastChanged converts UTC ISO to local de-DE date', () => {
    expect(formatLastChanged('2026-04-01T12:00:00Z')).toMatch(/2026/);
  });
  it('formatLastChanged returns input on invalid date', () => {
    expect(formatLastChanged('not-a-date')).toBe('not-a-date');
  });
});
