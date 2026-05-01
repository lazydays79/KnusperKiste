import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';

import { type RecipeRepository, RecipeValidationError } from '../../db/recipe-repository.js';
import type { ListFilters, Recipe } from '../../domain/recipe.js';
import { RECIPE_LIMITS } from '../../domain/recipe.js';
import { ProblemError, PROBLEM_TYPES } from '../problem.js';
import {
  RecipeIdParamsSchema,
  RecipeInputSchema,
  RecipeListQuerySchema,
  RecipeListResponseSchema,
  RecipeSchema,
  type RecipeIdParamsDto,
  type RecipeInputDto,
  type RecipeListQueryDto,
} from './schemas.js';

export interface RecipesRoutesOptions {
  readonly repository: RecipeRepository;
  /**
   * Optional callback fired after every successful create/replace/delete
   * so the metrics layer can refresh `recipes_total`. Read operations
   * do not invoke it.
   */
  readonly onMutation?: () => void;
}

function recipeToDto(recipe: Recipe): Record<string, unknown> {
  return {
    id: recipe.id,
    lastChanged: recipe.lastChanged.toISOString(),
    name: recipe.name,
    program: recipe.program,
    fach: recipe.fach,
    temperatureCelsius: recipe.temperatureCelsius,
    durationMinutes: recipe.durationMinutes,
    additionalNotes: recipe.additionalNotes,
  };
}

/**
 * Apply documented defaults to a list-query DTO.
 *
 * Fastify's Ajv applies the JSON-schema `default` values during
 * validation, so the runtime path normally always has fully-populated
 * fields. We still defend against the schema-less call path (test
 * doubles, internal use) so the repository never sees `undefined`
 * sort or paging fields.
 *
 * Exported for direct unit testing.
 */
export function applyListDefaults(query: RecipeListQueryDto): ListFilters {
  return {
    page: query.page ?? RECIPE_LIMITS.pageMin,
    pageSize: query.pageSize ?? RECIPE_LIMITS.pageSizeDefault,
    sortBy: query.sortBy ?? 'lastChanged',
    order: query.order ?? 'desc',
    q: query.q,
    program: query.program,
    durationMin: query.durationMin,
    durationMax: query.durationMax,
  };
}

function repoErrorToProblem(err: RecipeValidationError): ProblemError {
  return new ProblemError({
    slug: PROBLEM_TYPES.validationFailed,
    detail: err.message,
    errors: [{ path: err.path, message: err.message }],
  });
}

function ensureDurationRange(query: RecipeListQueryDto): void {
  if (
    query.durationMin !== undefined &&
    query.durationMax !== undefined &&
    query.durationMin > query.durationMax
  ) {
    throw new ProblemError({
      slug: PROBLEM_TYPES.validationFailed,
      detail: '`durationMin` darf nicht größer als `durationMax` sein.',
      errors: [
        {
          path: '/durationMin',
          message: 'Untergrenze ist größer als die Obergrenze.',
        },
      ],
    });
  }
}

// Exported as a plugin function. Fastify expects a Promise return type
// even when no `await` happens in the body. We mark it as a synchronous
// closure with `Promise.resolve` so the eslint rule passes; behaviour is
// identical because Fastify's plugin runner awaits whatever we return.
export const recipesRoutes: FastifyPluginAsync<RecipesRoutesOptions> = (
  app: FastifyInstance,
  options,
) => {
  const { repository, onMutation } = options;

  app.get<{ Querystring: RecipeListQueryDto }>(
    '/recipes',
    {
      schema: {
        operationId: 'listRecipes',
        summary: 'Rezepte auflisten',
        querystring: RecipeListQuerySchema,
        response: {
          200: RecipeListResponseSchema,
        },
      },
    },
    async (request) => {
      ensureDurationRange(request.query);
      const filters = applyListDefaults(request.query);
      const result = await repository.list(filters);
      return {
        items: result.items.map(recipeToDto),
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
      };
    },
  );

  app.get<{ Params: RecipeIdParamsDto }>(
    '/recipes/:id',
    {
      schema: {
        operationId: 'getRecipe',
        summary: 'Einzelnes Rezept abrufen',
        params: RecipeIdParamsSchema,
        response: { 200: RecipeSchema },
      },
    },
    async (request) => {
      const recipe = await repository.findById(request.params.id);
      if (recipe === null) {
        throw new ProblemError({ slug: PROBLEM_TYPES.recipeNotFound });
      }
      return recipeToDto(recipe);
    },
  );

  app.post<{ Body: RecipeInputDto }>(
    '/recipes',
    {
      schema: {
        operationId: 'createRecipe',
        summary: 'Neues Rezept anlegen',
        body: RecipeInputSchema,
        response: { 201: RecipeSchema },
      },
    },
    async (request: FastifyRequest<{ Body: RecipeInputDto }>, reply: FastifyReply) => {
      const dto: RecipeInputDto = request.body;
      let created: Recipe;
      try {
        created = await repository.create({
          name: dto.name,
          program: dto.program,
          fach: dto.fach,
          temperatureCelsius: dto.temperatureCelsius,
          durationMinutes: dto.durationMinutes,
          additionalNotes: dto.additionalNotes ?? null,
        });
      } catch (err) {
        if (err instanceof RecipeValidationError) throw repoErrorToProblem(err);
        throw err;
      }
      onMutation?.();
      reply.code(201).header('location', `/api/v1/recipes/${created.id}`);
      return recipeToDto(created);
    },
  );

  app.put<{ Params: RecipeIdParamsDto; Body: RecipeInputDto }>(
    '/recipes/:id',
    {
      schema: {
        operationId: 'replaceRecipe',
        summary: 'Rezept vollständig ersetzen',
        params: RecipeIdParamsSchema,
        body: RecipeInputSchema,
        response: { 200: RecipeSchema },
      },
    },
    async (request) => {
      const dto: RecipeInputDto = request.body;
      let updated: Recipe | null;
      try {
        updated = await repository.replace(request.params.id, {
          name: dto.name,
          program: dto.program,
          fach: dto.fach,
          temperatureCelsius: dto.temperatureCelsius,
          durationMinutes: dto.durationMinutes,
          additionalNotes: dto.additionalNotes ?? null,
        });
      } catch (err) {
        if (err instanceof RecipeValidationError) throw repoErrorToProblem(err);
        throw err;
      }
      if (updated === null) {
        throw new ProblemError({ slug: PROBLEM_TYPES.recipeNotFound });
      }
      onMutation?.();
      return recipeToDto(updated);
    },
  );

  app.delete<{ Params: RecipeIdParamsDto }>(
    '/recipes/:id',
    {
      schema: {
        operationId: 'deleteRecipe',
        summary: 'Rezept löschen',
        params: RecipeIdParamsSchema,
        response: {
          204: { type: 'null', description: 'Rezept wurde gelöscht.' },
        },
      },
    },
    async (request, reply) => {
      const ok = await repository.delete(request.params.id);
      if (!ok) throw new ProblemError({ slug: PROBLEM_TYPES.recipeNotFound });
      onMutation?.();
      reply.code(204);
      return null;
    },
  );

  return Promise.resolve();
};
