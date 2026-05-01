import { describe, expect, it } from 'vitest';

import { FACH_VALUES, PROGRAM_VALUES, RECIPE_LIMITS } from '../../domain/recipe.js';
import {
  SCHEMA_FACH_VALUES,
  SCHEMA_NAME_LENGTH,
  SCHEMA_NOTES_LENGTH,
  SCHEMA_PROGRAM_VALUES,
} from './recipes.js';

/**
 * The Drizzle schema duplicates a handful of constants because
 * drizzle-kit's CommonJS schema loader cannot resolve `.js`-suffixed
 * cross-directory imports. This test keeps both halves in sync — any
 * drift between domain and schema breaks the suite.
 *
 * backend.md §Persistenz: identical enum values, identical max
 * lengths.
 */
describe('schema/recipes constants stay in sync with domain/recipe', () => {
  it('uses the same program values', () => {
    expect([...SCHEMA_PROGRAM_VALUES]).toEqual([...PROGRAM_VALUES]);
  });

  it('uses the same fach values', () => {
    expect([...SCHEMA_FACH_VALUES]).toEqual([...FACH_VALUES]);
  });

  it('uses the same name length limit', () => {
    expect(SCHEMA_NAME_LENGTH).toBe(RECIPE_LIMITS.nameMax);
  });

  it('uses the same additionalNotes length limit', () => {
    expect(SCHEMA_NOTES_LENGTH).toBe(RECIPE_LIMITS.additionalNotesMax);
  });
});
