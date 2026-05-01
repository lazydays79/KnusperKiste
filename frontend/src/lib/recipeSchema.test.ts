import { describe, expect, it } from 'vitest';
import { parseRecipeFormInput, recipeSubmitSchema } from './recipeSchema';

// web-frontend.md §Forms boundaries: temperatureCelsius 30..250,
// durationMinutes 5..999, name 1..200 trimmed, additionalNotes 0..4096.

const VALID = {
  name: 'Pommes',
  program: 'AIRFRY',
  fach: 'OBEN',
  temperatureCelsius: 200,
  durationMinutes: 18,
  additionalNotes: '',
};

describe('recipeSubmitSchema', () => {
  it('accepts a fully valid payload', () => {
    expect(recipeSubmitSchema.parse(VALID).name).toBe('Pommes');
  });

  it('web-frontend.md §Forms: name 1..200 boundaries', () => {
    expect(recipeSubmitSchema.safeParse({ ...VALID, name: '' }).success).toBe(false);
    expect(recipeSubmitSchema.safeParse({ ...VALID, name: '   ' }).success).toBe(false);
    expect(recipeSubmitSchema.safeParse({ ...VALID, name: 'a' }).success).toBe(true);
    expect(recipeSubmitSchema.safeParse({ ...VALID, name: 'a'.repeat(200) }).success).toBe(true);
    expect(recipeSubmitSchema.safeParse({ ...VALID, name: 'a'.repeat(201) }).success).toBe(false);
  });

  it('web-frontend.md §Forms: temperatureCelsius 30..250 boundaries', () => {
    [29, 250.5, 251].forEach((v) => {
      expect(recipeSubmitSchema.safeParse({ ...VALID, temperatureCelsius: v }).success).toBe(false);
    });
    [30, 100, 250].forEach((v) => {
      expect(recipeSubmitSchema.safeParse({ ...VALID, temperatureCelsius: v }).success).toBe(true);
    });
  });

  it('web-frontend.md §Forms: durationMinutes 5..999 boundaries', () => {
    [4, 4.5, 1000].forEach((v) => {
      expect(recipeSubmitSchema.safeParse({ ...VALID, durationMinutes: v }).success).toBe(false);
    });
    [5, 18, 999].forEach((v) => {
      expect(recipeSubmitSchema.safeParse({ ...VALID, durationMinutes: v }).success).toBe(true);
    });
  });

  it('web-frontend.md §Forms: additionalNotes 0..4096', () => {
    expect(recipeSubmitSchema.safeParse({ ...VALID, additionalNotes: 'x'.repeat(4096) }).success).toBe(true);
    expect(recipeSubmitSchema.safeParse({ ...VALID, additionalNotes: 'x'.repeat(4097) }).success).toBe(false);
  });

  it('rejects unknown program / fach values', () => {
    expect(recipeSubmitSchema.safeParse({ ...VALID, program: 'X' }).success).toBe(false);
    expect(recipeSubmitSchema.safeParse({ ...VALID, fach: 'Y' }).success).toBe(false);
  });
});

describe('parseRecipeFormInput', () => {
  it('coerces numeric form input strings to numbers', () => {
    const r = parseRecipeFormInput({
      name: ' Pommes ',
      program: 'AIRFRY',
      fach: 'OBEN',
      temperatureCelsius: '200',
      durationMinutes: '18',
      additionalNotes: '',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.temperatureCelsius).toBe(200);
      expect(r.data.durationMinutes).toBe(18);
      expect(r.data.name).toBe('Pommes');
    }
  });

  it('treats blank numeric strings as invalid (NaN)', () => {
    const r = parseRecipeFormInput({
      name: 'Pommes',
      program: 'AIRFRY',
      fach: 'OBEN',
      temperatureCelsius: '',
      durationMinutes: '18',
      additionalNotes: '',
    });
    expect(r.success).toBe(false);
  });

  it('treats blank duration string as invalid', () => {
    const r = parseRecipeFormInput({
      name: 'Pommes',
      program: 'AIRFRY',
      fach: 'OBEN',
      temperatureCelsius: 200,
      durationMinutes: '',
      additionalNotes: '',
    });
    expect(r.success).toBe(false);
  });

  it('handles already-numeric inputs unchanged', () => {
    const r = parseRecipeFormInput({
      name: 'Pommes',
      program: 'AIRFRY',
      fach: 'OBEN',
      temperatureCelsius: 200,
      durationMinutes: 18,
      additionalNotes: 'note',
    });
    expect(r.success).toBe(true);
  });

  it('replaces undefined notes with empty string', () => {
    const r = parseRecipeFormInput({
      name: 'Pommes',
      program: 'AIRFRY',
      fach: 'OBEN',
      temperatureCelsius: 200,
      durationMinutes: 18,
    } as never);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.additionalNotes).toBe('');
  });
});
