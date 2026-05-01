import { fastifySwagger } from '@fastify/swagger';
import { fastifySwaggerUi } from '@fastify/swagger-ui';
import { randomUUID } from 'node:crypto';
import Fastify, {
  type FastifyBaseLogger,
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from 'fastify';

import type { AppEnv } from './config/env.js';
import type { RecipeRepository } from './db/recipe-repository.js';
import { healthRoutes, type HealthRoutesOptions } from './api/health/routes.js';
import {
  buildProblem,
  isDatabaseUnavailableError,
  ProblemError,
  PROBLEM_TYPES,
  type Problem,
  type ProblemFieldError,
} from './api/problem.js';
import { recipesRoutes } from './api/recipes/routes.js';

export interface BuildAppOptions {
  readonly env: AppEnv;
  readonly logger: FastifyBaseLogger;
  readonly repository: RecipeRepository;
  readonly health: HealthRoutesOptions;
  /** Optional metric callbacks; invoked once per HTTP request. */
  readonly onRequestComplete?: (info: {
    method: string;
    routePattern: string;
    statusCode: number;
  }) => void;
  /** Optional callback fired after every successful mutation. */
  readonly onMutation?: () => void;
}

const ACCESS_LOG_IGNORE = new Set(['/livez', '/readyz']);

const PROBLEM_CONTENT_TYPE = 'application/problem+json; charset=utf-8';

/**
 * Convert a Fastify schema-validation error into a list of structured
 * field errors. Fastify Ajv errors have an `instancePath` like
 * `/temperatureCelsius` which already matches our public contract.
 *
 * Exported for tests; the function is otherwise an internal detail of
 * `errorToProblem`.
 */
export function ajvErrorsToFieldErrors(
  err: FastifyError,
): readonly ProblemFieldError[] | undefined {
  if (!err.validation) return undefined;
  return err.validation.map((entry) => ({
    path:
      typeof entry.instancePath === 'string' && entry.instancePath.length > 0
        ? entry.instancePath
        : '/',
    message: entry.message ?? 'ungültiger Wert',
  }));
}

/**
 * Map a thrown error to an RFC-9457 Problem. Order of checks:
 *  1. Explicit `ProblemError` thrown by route handlers.
 *  2. Schema validation errors (`err.validation`).
 *  3. Fastify HTTP errors with a known status (413, 415, 405, 404).
 *  4. mysql2/driver errors that mean the DB is unreachable.
 *  5. Anything else → 500.
 *
 * Exported for tests so the 4xx/5xx branches that are hard to reach
 * through Fastify's full request pipeline can still be covered.
 */
export function errorToProblem(err: unknown, instance: string): Problem {
  if (err instanceof ProblemError) {
    return buildProblem({
      slug: err.slug,
      ...(err.detail !== undefined ? { detail: err.detail } : {}),
      ...(err.errors !== undefined ? { errors: err.errors } : {}),
      ...(err.retryAfterSeconds !== undefined ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
      instance,
    });
  }

  const fastifyErr = err as FastifyError;
  if (fastifyErr?.validation !== undefined) {
    const fieldErrors = ajvErrorsToFieldErrors(fastifyErr);
    return buildProblem({
      slug: PROBLEM_TYPES.validationFailed,
      detail: fastifyErr.message,
      ...(fieldErrors !== undefined ? { errors: fieldErrors } : {}),
      instance,
    });
  }

  const status = (err as { statusCode?: number }).statusCode;
  if (status === 413) {
    return buildProblem({ slug: PROBLEM_TYPES.payloadTooLarge, instance });
  }
  if (status === 415) {
    return buildProblem({ slug: PROBLEM_TYPES.unsupportedMediaType, instance });
  }
  if (status === 405) {
    return buildProblem({ slug: PROBLEM_TYPES.methodNotAllowed, instance });
  }
  if (status === 404) {
    return buildProblem({ slug: PROBLEM_TYPES.recipeNotFound, instance });
  }

  if (isDatabaseUnavailableError(err)) {
    return buildProblem({
      slug: PROBLEM_TYPES.databaseUnavailable,
      retryAfterSeconds: 1,
      instance,
    });
  }

  return buildProblem({ slug: PROBLEM_TYPES.internalError, instance });
}

function sendProblem(reply: FastifyReply, problem: Problem): void {
  reply.type(PROBLEM_CONTENT_TYPE).code(problem.status);
  if (problem.retryAfterSeconds !== undefined) {
    reply.header('retry-after', String(problem.retryAfterSeconds));
  }
  // RFC 9457 does not define `retryAfterSeconds` as a member; we keep
  // the value out of the response body and surface it via the header
  // only.
  const body: Record<string, unknown> = {
    type: problem.type,
    title: problem.title,
    status: problem.status,
    detail: problem.detail,
  };
  if (problem.instance !== undefined) body.instance = problem.instance;
  if (problem.errors !== undefined) body.errors = problem.errors;
  void reply.send(body);
}

/**
 * Build a Fastify instance configured according to backend.md.
 *
 * The function is intentionally synchronous and free of side effects
 * other than registering plugins, so it can be used both by the real
 * `server.ts` entry point and by `app.inject()`-based tests.
 */
export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const { env, logger, repository, health, onRequestComplete, onMutation } = options;

  const app = Fastify({
    loggerInstance: logger,
    bodyLimit: env.KK_HTTP_BODY_LIMIT_BYTES,
    disableRequestLogging: true,
    genReqId: () => randomUUID(),
    requestIdHeader: 'x-request-id',
    trustProxy: false,
    ajv: {
      // Fastify defaults to `removeAdditional: true`, which silently
      // strips unknown body fields. backend.md §API → Validation
      // mandates a 400 with a structured error in that case, so we
      // disable removal and let `additionalProperties: false` produce
      // a real validation failure instead.
      customOptions: {
        coerceTypes: 'array',
        removeAdditional: false,
        useDefaults: true,
        allErrors: true,
      },
    },
  });

  // Make request-id observable on the response too (helps clients
  // surface it in error UIs — see web-frontend.md §API-Anbindung).
  // `onSend` runs before the response is flushed, so the header lands
  // in the actual HTTP message — `onResponse` would be too late.
  app.addHook('onSend', (request, reply, _payload, done) => {
    reply.header('x-request-id', request.id);
    done();
  });

  // Access log per request (single line, structured) — backend.md
  // §Logging → Access-Log.
  app.addHook('onResponse', (request, reply, done) => {
    if (!ACCESS_LOG_IGNORE.has(request.url.split('?')[0] ?? '')) {
      const responseTime = reply.elapsedTime;
      request.log.info(
        {
          method: request.method,
          path: request.url,
          status: reply.statusCode,
          durationMs: Math.round(responseTime),
          requestId: request.id,
        },
        'request completed',
      );
    }
    done();
  });

  // Metrics callback: count every request once.
  if (onRequestComplete) {
    app.addHook('onResponse', (request, reply, done) => {
      const routePattern =
        // `routeOptions.url` is the registered pattern (`/api/v1/recipes/:id`),
        // not the concrete path — this is what the cardinality-safe metric
        // expects.
        request.routeOptions?.url ?? request.url;
      onRequestComplete({
        method: request.method,
        routePattern,
        statusCode: reply.statusCode,
      });
      done();
    });
  }

  // Central error handler — every error response leaves the app as
  // RFC-9457 Problem Details.
  app.setErrorHandler((err: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    const problem = errorToProblem(err, request.url);
    if (problem.status >= 500) {
      // Log full error, but DO NOT include it in the response detail.
      request.log.error({ err }, 'request failed with server error');
    } else {
      // For 4xx, log the request body if it is small enough — Pino
      // redaction will scrub anything sensitive.
      request.log.warn({ err, body: request.body }, 'request failed with client error');
    }
    sendProblem(reply, problem);
  });

  app.setNotFoundHandler((request: FastifyRequest, reply: FastifyReply) => {
    const problem = buildProblem({
      slug: PROBLEM_TYPES.recipeNotFound,
      detail: `Die Ressource ${request.url} existiert nicht.`,
      instance: request.url,
    });
    // setNotFoundHandler should not log at warn for genuine 404s — they
    // happen often and are not interesting; the access-log hook still
    // records them at info.
    sendProblem(reply, problem);
  });

  // OpenAPI generation is opt-in per route via the `schema` field.
  await app.register(fastifySwagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'Knusperkiste Backend',
        description: 'REST-API zur Verwaltung der AirFryer-Rezepte.',
        version: '0.1.0',
      },
      servers: [{ url: '/api/v1' }],
    },
  });

  await app.register(fastifySwaggerUi, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', deepLinking: false },
    staticCSP: true,
  });

  await app.register(healthRoutes, health);

  await app.register(
    async (instance) => {
      await instance.register(recipesRoutes, {
        repository,
        ...(onMutation ? { onMutation } : {}),
      });
    },
    { prefix: '/api/v1' },
  );

  return app;
}
