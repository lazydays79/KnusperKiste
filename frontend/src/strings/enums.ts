// web-frontend.md §UI-Sprache:
// - Program labels are the english enum values themselves; they match the
//   labels printed on the air fryer and are treated as proper nouns.
// - Fach labels are translated to German.
// web-frontend.md §Komponenten-Spezifika: each program also has a tonal
// background colour family used by the badge component.

export const PROGRAM_VALUES = [
  'AIRFRY',
  'ROAST',
  'BAKE',
  'GRILL',
  'REHEAT',
  'DRY',
  'PROOF',
] as const;

export type Program = (typeof PROGRAM_VALUES)[number];

export const FACH_VALUES = ['OBEN', 'UNTEN', 'EGAL'] as const;
export type Fach = (typeof FACH_VALUES)[number];

// English enum values double as visible labels — proper nouns / device labels.
export const PROGRAM_LABELS: Readonly<Record<Program, string>> = Object.freeze({
  AIRFRY: 'AIRFRY',
  ROAST: 'ROAST',
  BAKE: 'BAKE',
  GRILL: 'GRILL',
  REHEAT: 'REHEAT',
  DRY: 'DRY',
  PROOF: 'PROOF',
});

export const FACH_LABELS: Readonly<Record<Fach, string>> = Object.freeze({
  OBEN: 'Oben',
  UNTEN: 'Unten',
  EGAL: 'Beliebig',
});

// Token suffixes that resolve to the program-badge CSS variables (see
// src/styles/theme.css). The badge component composes the final Tailwind
// classes from these suffixes.
export interface ProgramBadgeTokens {
  readonly bg: string;
  readonly fg: string;
  readonly familyName:
    | 'amber'
    | 'crust'
    | 'sand'
    | 'tomato'
    | 'olive'
    | 'beige'
    | 'yellow';
}

export const PROGRAM_BADGE_TOKENS: Readonly<Record<Program, ProgramBadgeTokens>> = Object.freeze({
  AIRFRY: { bg: 'bg-program-airfry-bg', fg: 'text-program-airfry-fg', familyName: 'amber' },
  ROAST: { bg: 'bg-program-roast-bg', fg: 'text-program-roast-fg', familyName: 'crust' },
  BAKE: { bg: 'bg-program-bake-bg', fg: 'text-program-bake-fg', familyName: 'sand' },
  GRILL: { bg: 'bg-program-grill-bg', fg: 'text-program-grill-fg', familyName: 'tomato' },
  REHEAT: { bg: 'bg-program-reheat-bg', fg: 'text-program-reheat-fg', familyName: 'olive' },
  DRY: { bg: 'bg-program-dry-bg', fg: 'text-program-dry-fg', familyName: 'beige' },
  PROOF: { bg: 'bg-program-proof-bg', fg: 'text-program-proof-fg', familyName: 'yellow' },
});

export function programLabel(program: Program): string {
  return PROGRAM_LABELS[program];
}

export function fachLabel(fach: Fach): string {
  return FACH_LABELS[fach];
}

export function programBadgeTokens(program: Program): ProgramBadgeTokens {
  return PROGRAM_BADGE_TOKENS[program];
}
