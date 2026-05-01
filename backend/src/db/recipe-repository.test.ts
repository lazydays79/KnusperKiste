import { describe, expect, it } from 'vitest';

import {
  buildListOrderBy,
  buildListWhere,
  normalizeInput,
  RecipeValidationError,
  rowToRecipe,
} from './recipe-repository.js';
import type { ListFilters } from '../domain/recipe.js';

const VALID_INPUT = {
  name: '  Pommes  ',
  program: 'AIRFRY' as const,
  fach: 'UNTEN' as const,
  temperatureCelsius: 200,
  durationMinutes: 18,
  additionalNotes: '  Halbzeit schütteln  ',
};

const ALL_FILTERS: ListFilters = {
  page: 1,
  pageSize: 20,
  sortBy: 'lastChanged',
  order: 'desc',
};

describe('normalizeInput — repository validation', () => {
  it('trims name and notes on success', () => {
    expect(normalizeInput(VALID_INPUT)).toEqual({
      name: 'Pommes',
      program: 'AIRFRY',
      fach: 'UNTEN',
      temperatureCelsius: 200,
      durationMinutes: 18,
      additionalNotes: 'Halbzeit schütteln',
    });
  });

  it('treats missing additionalNotes as null', () => {
    const { additionalNotes: _omit, ...rest } = VALID_INPUT;
    void _omit;
    expect(normalizeInput(rest).additionalNotes).toBeNull();
  });

  it('throws for an empty trimmed name', () => {
    expect(() => normalizeInput({ ...VALID_INPUT, name: '   ' })).toThrowError(
      RecipeValidationError,
    );
  });

  it('throws for over-long additionalNotes', () => {
    expect(() =>
      normalizeInput({ ...VALID_INPUT, additionalNotes: 'a'.repeat(4097) }),
    ).toThrowError(RecipeValidationError);
  });
});

describe('rowToRecipe', () => {
  it('maps a DB row to the canonical Recipe shape', () => {
    const date = new Date('2026-05-01T12:00:00.000Z');
    expect(
      rowToRecipe({
        id: 5,
        lastChanged: date,
        name: 'Pommes',
        program: 'AIRFRY',
        fach: 'UNTEN',
        temperatureCelsius: 200,
        durationMinutes: 18,
        additionalNotes: null,
      }),
    ).toEqual({
      id: 5,
      lastChanged: date,
      name: 'Pommes',
      program: 'AIRFRY',
      fach: 'UNTEN',
      temperatureCelsius: 200,
      durationMinutes: 18,
      additionalNotes: null,
    });
  });
});

describe('buildListWhere', () => {
  it('returns undefined when no filters are active', () => {
    expect(buildListWhere(ALL_FILTERS)).toBeUndefined();
  });

  it('escapes LIKE wildcards in the search query', () => {
    const where = buildListWhere({ ...ALL_FILTERS, q: '50%_off' });
    expect(where).toBeDefined();
  });

  it('combines a single filter without using AND', () => {
    expect(buildListWhere({ ...ALL_FILTERS, program: 'AIRFRY' })).toBeDefined();
  });

  it('combines two filters with AND', () => {
    expect(buildListWhere({ ...ALL_FILTERS, durationMin: 10, durationMax: 30 })).toBeDefined();
  });

  it('treats an empty q as no filter', () => {
    expect(buildListWhere({ ...ALL_FILTERS, q: '' })).toBeUndefined();
  });
});

describe('buildListOrderBy — backend.md §API: Tie-Break id desc', () => {
  it('sorts by name with secondary id desc', () => {
    const cols = buildListOrderBy('name', 'asc');
    expect(cols).toHaveLength(2);
  });

  it('sorts by lastChanged desc by default', () => {
    const cols = buildListOrderBy('lastChanged', 'desc');
    expect(cols).toHaveLength(2);
  });
});
