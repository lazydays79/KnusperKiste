import { describe, expect, it } from 'vitest';
import {
  FACH_LABELS,
  FACH_VALUES,
  PROGRAM_BADGE_TOKENS,
  PROGRAM_LABELS,
  PROGRAM_VALUES,
  fachLabel,
  programBadgeTokens,
  programLabel,
} from './enums';

// web-frontend.md §UI-Sprache & §Komponenten-Spezifika:
// the program/fach mappers must be exhaustive (every enum value has a label
// and, for programs, an associated badge family).

describe('enum mappers', () => {
  it('web-frontend.md §UI-Sprache: program label is the english enum value', () => {
    PROGRAM_VALUES.forEach((p) => {
      expect(PROGRAM_LABELS[p]).toBe(p);
      expect(programLabel(p)).toBe(p);
    });
  });

  it('web-frontend.md §UI-Sprache: fach has German labels', () => {
    expect(FACH_LABELS.OBEN).toBe('Oben');
    expect(FACH_LABELS.UNTEN).toBe('Unten');
    expect(FACH_LABELS.EGAL).toBe('Beliebig');
    FACH_VALUES.forEach((f) => {
      expect(fachLabel(f)).toBe(FACH_LABELS[f]);
    });
  });

  it('web-frontend.md §Komponenten-Spezifika: every program has a badge family', () => {
    PROGRAM_VALUES.forEach((p) => {
      const tokens = programBadgeTokens(p);
      expect(tokens.bg).toMatch(/^bg-program-[a-z]+-bg$/);
      expect(tokens.fg).toMatch(/^text-program-[a-z]+-fg$/);
      expect(tokens.familyName).toMatch(/^(amber|crust|sand|tomato|olive|beige|yellow)$/);
    });
  });

  it('PROGRAM_BADGE_TOKENS has no missing entries', () => {
    expect(Object.keys(PROGRAM_BADGE_TOKENS)).toHaveLength(PROGRAM_VALUES.length);
  });
});
