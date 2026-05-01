import { describe, expect, it } from 'vitest';
import { contrastRatio, parseHex, relativeLuminance, WCAG_AA_LARGE, WCAG_AA_NORMAL } from './contrast';
import { PROGRAM_VALUES } from '../strings/enums';

// web-frontend.md §Tests rund um das Theme:
// - Token-Snapshot-Test
// - Contrast test for theme- and program-badge token pairs (WCAG AA)
// - Program-badge exhaustive mapping

// Mirror of the tokens declared in src/styles/theme.css. Kept in code so
// vitest does not have to parse CSS, and changes there must be reflected here
// on purpose (the test acts as a guard).
const LIGHT_TOKENS = {
  surfaceBase: '#FAF6F0',
  surfaceRaised: '#FFFFFF',
  surfaceSunken: '#F2EBE0',
  borderSubtle: '#E8DFCF',
  borderStrong: '#C9BBA5',
  textPrimary: '#2A2118',
  textSecondary: '#6B5A47',
  textMuted: '#8C7B66',
  brand: '#D2691E',
  brand50: '#FBEEE0',
  brand700: '#8C4515',
  herb: '#6B7A3A',
  statusSuccess: '#3F6E3A',
  statusWarning: '#B8801A',
  statusDanger: '#A8331E',
  statusInfo: '#6B7A3A',
} as const;

const DARK_TOKENS = {
  surfaceBase: '#1C1612',
  surfaceRaised: '#241D18',
  surfaceSunken: '#15110D',
  borderSubtle: '#3A2F26',
  borderStrong: '#54453A',
  textPrimary: '#F1E8DC',
  textSecondary: '#B9A992',
  textMuted: '#8E7E69',
  brand: '#E8884A',
  brand400: '#E8884A',
  herb: '#9DAB6A',
  statusSuccess: '#7AB070',
  statusWarning: '#E2A848',
  statusDanger: '#E36A52',
  statusInfo: '#9DAB6A',
} as const;

const PROGRAM_BADGE_LIGHT: Record<(typeof PROGRAM_VALUES)[number], { bg: string; fg: string }> = {
  AIRFRY: { bg: '#F4D9A8', fg: '#5A3A0E' },
  ROAST: { bg: '#C49477', fg: '#2E1A0E' },
  BAKE: { bg: '#E8DCC2', fg: '#4A3A20' },
  GRILL: { bg: '#E5A8A0', fg: '#4A1410' },
  REHEAT: { bg: '#BFC8A0', fg: '#2E3A10' },
  DRY: { bg: '#EDE3D0', fg: '#5A4A30' },
  PROOF: { bg: '#E8DDA8', fg: '#4A3A0E' },
};

const PROGRAM_BADGE_DARK: Record<(typeof PROGRAM_VALUES)[number], { bg: string; fg: string }> = {
  AIRFRY: { bg: '#E8B870', fg: '#1F1408' },
  ROAST: { bg: '#C49B7A', fg: '#1A0E08' },
  BAKE: { bg: '#D8C8A0', fg: '#1F1808' },
  GRILL: { bg: '#E5938A', fg: '#1F0A08' },
  REHEAT: { bg: '#B0BC85', fg: '#181F08' },
  DRY: { bg: '#DAD0B8', fg: '#1F1808' },
  PROOF: { bg: '#DCC880', fg: '#1F1808' },
};

describe('contrast helpers', () => {
  it('parses 6-digit hex', () => {
    expect(parseHex('#FFFFFF')).toEqual({ r: 255, g: 255, b: 255 });
  });
  it('parses 3-digit hex', () => {
    expect(parseHex('#FFF')).toEqual({ r: 255, g: 255, b: 255 });
  });
  it('rejects invalid hex', () => {
    expect(() => parseHex('#xyz')).toThrow();
    expect(() => parseHex('#12345')).toThrow();
  });
  it('computes relative luminance', () => {
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 4);
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBeCloseTo(0, 4);
  });
  it('computes contrast ratio (white vs black = 21)', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 1);
  });
});

describe('web-frontend.md §Tests rund um das Theme: token snapshot', () => {
  it('every semantic light/dark pair declared', () => {
    const lightKeys = Object.keys(LIGHT_TOKENS);
    const darkKeys = Object.keys(DARK_TOKENS);
    // Critical pairs must exist in both themes:
    ['surfaceBase', 'surfaceRaised', 'textPrimary', 'textSecondary', 'brand', 'statusDanger'].forEach((key) => {
      expect(lightKeys).toContain(key);
      expect(darkKeys).toContain(key);
    });
  });
});

describe('web-frontend.md §Tests rund um das Theme: WCAG AA contrast', () => {
  // Body-text pairs must meet AA normal (4.5:1).
  const bodyPairs = [
    { name: 'text.primary on surface.base (light)', a: LIGHT_TOKENS.textPrimary, b: LIGHT_TOKENS.surfaceBase },
    { name: 'text.primary on surface.raised (light)', a: LIGHT_TOKENS.textPrimary, b: LIGHT_TOKENS.surfaceRaised },
    { name: 'text.secondary on surface.base (light)', a: LIGHT_TOKENS.textSecondary, b: LIGHT_TOKENS.surfaceBase },
    { name: 'text.primary on surface.base (dark)', a: DARK_TOKENS.textPrimary, b: DARK_TOKENS.surfaceBase },
    { name: 'text.primary on surface.raised (dark)', a: DARK_TOKENS.textPrimary, b: DARK_TOKENS.surfaceRaised },
    { name: 'text.secondary on surface.base (dark)', a: DARK_TOKENS.textSecondary, b: DARK_TOKENS.surfaceBase },
  ];
  bodyPairs.forEach(({ name, a, b }) => {
    it(`${name} >= 4.5:1`, () => {
      expect(contrastRatio(a, b)).toBeGreaterThanOrEqual(WCAG_AA_NORMAL);
    });
  });

  // Large/UI element pairs may use the relaxed 3:1 threshold.
  const largePairs = [
    { name: 'brand on surface.raised (light, large)', a: LIGHT_TOKENS.brand, b: LIGHT_TOKENS.surfaceRaised },
    { name: 'status.danger on surface.raised (light, large)', a: LIGHT_TOKENS.statusDanger, b: LIGHT_TOKENS.surfaceRaised },
    { name: 'brand on surface.base (dark, large)', a: DARK_TOKENS.brand, b: DARK_TOKENS.surfaceBase },
    { name: 'status.danger on surface.base (dark, large)', a: DARK_TOKENS.statusDanger, b: DARK_TOKENS.surfaceBase },
  ];
  largePairs.forEach(({ name, a, b }) => {
    it(`${name} >= 3:1`, () => {
      expect(contrastRatio(a, b)).toBeGreaterThanOrEqual(WCAG_AA_LARGE);
    });
  });
});

describe('web-frontend.md §Komponenten-Spezifika: program badge contrast (WCAG AA)', () => {
  PROGRAM_VALUES.forEach((p) => {
    it(`light theme: ${p} fg on bg >= 4.5:1`, () => {
      const { fg, bg } = PROGRAM_BADGE_LIGHT[p];
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(WCAG_AA_NORMAL);
    });
    it(`dark theme: ${p} fg on bg >= 4.5:1`, () => {
      const { fg, bg } = PROGRAM_BADGE_DARK[p];
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(WCAG_AA_NORMAL);
    });
  });
});
