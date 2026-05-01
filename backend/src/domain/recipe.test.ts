import { describe, expect, it } from 'vitest';

import {
  FACH_VALUES,
  PROGRAM_VALUES,
  RECIPE_LIMITS,
  normalizeAdditionalNotes,
  normalizeName,
} from './recipe.js';

/**
 * backend.md §Persistenz / §API: list of programs and fach values must
 * match these exact strings. The DB schema duplicates them — the test
 * keeps both halves in sync.
 */
describe('domain/recipe constants', () => {
  it('lists the seven documented program values', () => {
    expect([...PROGRAM_VALUES]).toEqual([
      'AIRFRY',
      'ROAST',
      'BAKE',
      'GRILL',
      'REHEAT',
      'DRY',
      'PROOF',
    ]);
  });

  it('lists the three documented fach values', () => {
    expect([...FACH_VALUES]).toEqual(['OBEN', 'UNTEN', 'EGAL']);
  });

  it('exposes the documented numeric limits', () => {
    // backend.md §API → Listen-Endpunkt and §Validation
    expect(RECIPE_LIMITS).toMatchObject({
      nameMin: 1,
      nameMax: 200,
      temperatureCelsiusMin: 30,
      temperatureCelsiusMax: 250,
      durationMinutesMin: 5,
      durationMinutesMax: 999,
      additionalNotesMax: 4096,
      pageSizeDefault: 20,
      pageSizeMax: 100,
    });
  });
});

describe('normalizeName (backend.md §Validation: name 1–200 nach Trim)', () => {
  it.each([
    ['plain', 'Pommes', 'Pommes'],
    ['leading and trailing spaces', '  Pommes  ', 'Pommes'],
    ['exactly the maximum length after trim', 'a'.repeat(200), 'a'.repeat(200)],
  ])('accepts %s', (_label, input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });

  it.each([
    ['empty string', ''],
    ['only whitespace', '   '],
    ['too long after trim', 'a'.repeat(201)],
  ])('rejects %s', (_label, input) => {
    expect(normalizeName(input)).toBeNull();
  });
});

describe('normalizeAdditionalNotes (backend.md §Validation: additionalNotes 0–4096, optional)', () => {
  it('returns null for undefined', () => {
    expect(normalizeAdditionalNotes(undefined)).toBeNull();
  });
  it('returns null for null', () => {
    expect(normalizeAdditionalNotes(null)).toBeNull();
  });
  it('returns null for empty string', () => {
    expect(normalizeAdditionalNotes('')).toBeNull();
  });
  it('returns null for whitespace-only', () => {
    expect(normalizeAdditionalNotes('   ')).toBeNull();
  });
  it('trims and returns the value', () => {
    expect(normalizeAdditionalNotes('  Halbzeit schütteln  ')).toBe('Halbzeit schütteln');
  });
  it('accepts exactly 4096 characters', () => {
    const value = 'a'.repeat(4096);
    expect(normalizeAdditionalNotes(value)).toBe(value);
  });
  it('returns undefined to flag an over-long string', () => {
    expect(normalizeAdditionalNotes('a'.repeat(4097))).toBeUndefined();
  });
});
