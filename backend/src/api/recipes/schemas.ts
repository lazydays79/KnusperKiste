import { Type, type Static } from '@sinclair/typebox';

import {
  FACH_VALUES,
  ORDER_VALUES,
  PROGRAM_VALUES,
  RECIPE_LIMITS,
  SORT_BY_VALUES,
} from '../../domain/recipe.js';

/**
 * TypeBox schemas for every Recipe-related request and response.
 *
 * Mirrors the contract documented in `docs/components/backend.md §API`:
 *  - JSON property names are camelCase.
 *  - Enum values are upper-case English literals.
 *  - `lastChanged` is ISO-8601 in UTC with `Z` suffix.
 *  - Unknown properties in request bodies are rejected
 *    (`additionalProperties: false`).
 */

const programLiterals = PROGRAM_VALUES.map((value) => Type.Literal(value));
const fachLiterals = FACH_VALUES.map((value) => Type.Literal(value));
const sortByLiterals = SORT_BY_VALUES.map((value) => Type.Literal(value));
const orderLiterals = ORDER_VALUES.map((value) => Type.Literal(value));

export const ProgramSchema = Type.Union(programLiterals, {
  $id: 'Program',
  description: 'Garprogramm der Heißluftfritteuse.',
});
export const FachSchema = Type.Union(fachLiterals, {
  $id: 'Fach',
  description: 'Position des Garguts im Gerät.',
});

export const RecipeIdSchema = Type.Integer({
  minimum: 1,
  description: 'Eindeutige Backend-ID des Rezepts.',
});

export const RecipeSchema = Type.Object(
  {
    id: RecipeIdSchema,
    lastChanged: Type.String({
      format: 'date-time',
      description: 'Zeitpunkt der letzten Änderung in UTC, ISO-8601 mit Z-Suffix.',
    }),
    name: Type.String({ minLength: RECIPE_LIMITS.nameMin, maxLength: RECIPE_LIMITS.nameMax }),
    program: ProgramSchema,
    fach: FachSchema,
    temperatureCelsius: Type.Integer({
      minimum: RECIPE_LIMITS.temperatureCelsiusMin,
      maximum: RECIPE_LIMITS.temperatureCelsiusMax,
    }),
    durationMinutes: Type.Integer({
      minimum: RECIPE_LIMITS.durationMinutesMin,
      maximum: RECIPE_LIMITS.durationMinutesMax,
    }),
    additionalNotes: Type.Union([
      Type.String({ minLength: 0, maxLength: RECIPE_LIMITS.additionalNotesMax }),
      Type.Null(),
    ]),
  },
  { $id: 'Recipe', additionalProperties: false },
);
export type RecipeDto = Static<typeof RecipeSchema>;

export const RecipeInputSchema = Type.Object(
  {
    name: Type.String({ minLength: RECIPE_LIMITS.nameMin, maxLength: RECIPE_LIMITS.nameMax }),
    program: ProgramSchema,
    fach: FachSchema,
    temperatureCelsius: Type.Integer({
      minimum: RECIPE_LIMITS.temperatureCelsiusMin,
      maximum: RECIPE_LIMITS.temperatureCelsiusMax,
    }),
    durationMinutes: Type.Integer({
      minimum: RECIPE_LIMITS.durationMinutesMin,
      maximum: RECIPE_LIMITS.durationMinutesMax,
    }),
    additionalNotes: Type.Optional(
      Type.Union([
        Type.String({ minLength: 0, maxLength: RECIPE_LIMITS.additionalNotesMax }),
        Type.Null(),
      ]),
    ),
  },
  { $id: 'RecipeInput', additionalProperties: false },
);
export type RecipeInputDto = Static<typeof RecipeInputSchema>;

export const RecipeListQuerySchema = Type.Object(
  {
    page: Type.Optional(
      Type.Integer({ minimum: RECIPE_LIMITS.pageMin, default: RECIPE_LIMITS.pageMin }),
    ),
    pageSize: Type.Optional(
      Type.Integer({
        minimum: RECIPE_LIMITS.pageSizeMin,
        maximum: RECIPE_LIMITS.pageSizeMax,
        default: RECIPE_LIMITS.pageSizeDefault,
      }),
    ),
    sortBy: Type.Optional(Type.Union(sortByLiterals, { default: 'lastChanged' })),
    order: Type.Optional(Type.Union(orderLiterals, { default: 'desc' })),
    q: Type.Optional(Type.String({ maxLength: RECIPE_LIMITS.searchQueryMax })),
    program: Type.Optional(ProgramSchema),
    durationMin: Type.Optional(
      Type.Integer({
        minimum: RECIPE_LIMITS.durationMinutesMin,
        maximum: RECIPE_LIMITS.durationMinutesMax,
      }),
    ),
    durationMax: Type.Optional(
      Type.Integer({
        minimum: RECIPE_LIMITS.durationMinutesMin,
        maximum: RECIPE_LIMITS.durationMinutesMax,
      }),
    ),
  },
  { $id: 'RecipeListQuery', additionalProperties: false },
);
export type RecipeListQueryDto = Static<typeof RecipeListQuerySchema>;

export const RecipeListResponseSchema = Type.Object(
  {
    items: Type.Array(RecipeSchema),
    page: Type.Integer({ minimum: 1 }),
    pageSize: Type.Integer({ minimum: 1 }),
    total: Type.Integer({ minimum: 0 }),
  },
  { $id: 'RecipeListResponse', additionalProperties: false },
);
export type RecipeListResponseDto = Static<typeof RecipeListResponseSchema>;

export const RecipeIdParamsSchema = Type.Object(
  {
    id: Type.Integer({ minimum: 1 }),
  },
  { additionalProperties: false },
);
export type RecipeIdParamsDto = Static<typeof RecipeIdParamsSchema>;

export const ProblemFieldErrorSchema = Type.Object(
  {
    path: Type.String(),
    message: Type.String(),
  },
  { additionalProperties: false },
);

export const ProblemSchema = Type.Object(
  {
    type: Type.String({ format: 'uri' }),
    title: Type.String(),
    status: Type.Integer({ minimum: 100, maximum: 599 }),
    detail: Type.String(),
    instance: Type.Optional(Type.String()),
    errors: Type.Optional(Type.Array(ProblemFieldErrorSchema)),
  },
  { $id: 'Problem', additionalProperties: false },
);
