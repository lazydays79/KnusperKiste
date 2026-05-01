/**
 * Domain constants and types for the Recipe entity.
 *
 * Single source of truth used by:
 *  - the Drizzle DB schema (`src/db/schema/recipes.ts`)
 *  - the TypeBox API schemas (`src/api/recipes/schemas.ts`)
 *  - the repository layer (`src/db/recipe-repository.ts`)
 *  - the integration tests
 *
 * Derived from `docs/components/backend.md §Persistenz → Entity Beschreibung`
 * and `§API`.
 */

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

/**
 * Sort fields exposed via the list endpoint. The repository must always
 * apply a deterministic secondary `id desc` tie-break (backend.md §API
 * → Listen-Endpunkt).
 */
export const SORT_BY_VALUES = ['name', 'lastChanged'] as const;
export type SortBy = (typeof SORT_BY_VALUES)[number];

export const ORDER_VALUES = ['asc', 'desc'] as const;
export type Order = (typeof ORDER_VALUES)[number];

export const RECIPE_LIMITS = {
  nameMin: 1,
  nameMax: 200,
  temperatureCelsiusMin: 30,
  temperatureCelsiusMax: 250,
  durationMinutesMin: 5,
  durationMinutesMax: 999,
  additionalNotesMax: 4096,
  searchQueryMax: 200,
  pageMin: 1,
  pageSizeMin: 1,
  pageSizeMax: 100,
  pageSizeDefault: 20,
} as const;

/** Canonical Recipe shape returned by the API and stored in the DB. */
export interface Recipe {
  readonly id: number;
  readonly lastChanged: Date;
  readonly name: string;
  readonly program: Program;
  readonly fach: Fach;
  readonly temperatureCelsius: number;
  readonly durationMinutes: number;
  readonly additionalNotes: string | null;
}

/**
 * Recipe input as accepted by POST/PUT. `id` and `lastChanged` are set by
 * the backend (backend.md §API → Rezept-Repräsentation).
 */
export interface RecipeInput {
  readonly name: string;
  readonly program: Program;
  readonly fach: Fach;
  readonly temperatureCelsius: number;
  readonly durationMinutes: number;
  /** Optional; absent or null means "no notes". */
  readonly additionalNotes?: string | null | undefined;
}

export interface ListFilters {
  readonly page: number;
  readonly pageSize: number;
  readonly sortBy: SortBy;
  readonly order: Order;
  readonly q?: string | undefined;
  readonly program?: Program | undefined;
  readonly durationMin?: number | undefined;
  readonly durationMax?: number | undefined;
}

export interface ListResult {
  readonly items: readonly Recipe[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
}

/**
 * Trim a name and verify the trimmed length is within the documented
 * range. Returns the trimmed name on success, `null` if the value is
 * invalid (empty after trim or too long). The schema layer also rejects
 * over-length input, but we enforce the trim semantics here so the
 * repository always stores the canonical, trimmed form.
 */
export function normalizeName(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < RECIPE_LIMITS.nameMin) return null;
  if (trimmed.length > RECIPE_LIMITS.nameMax) return null;
  return trimmed;
}

/**
 * Normalize the optional `additionalNotes` field. Returns:
 *  - `null` when the input is `undefined`, `null`, or empty after trim,
 *  - the trimmed string otherwise,
 *  - `undefined` to signal an invalid (too long) input — callers map
 *    this to a 400 validation error.
 *
 * We intentionally trim notes too: round-trip equality between API
 * input and DB output should be predictable.
 */
export function normalizeAdditionalNotes(
  raw: string | null | undefined,
): string | null | undefined {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > RECIPE_LIMITS.additionalNotesMax) return undefined;
  return trimmed;
}
