/**
 * RFC 9457 Problem Details for HTTP APIs.
 *
 * `docs/components/backend.md §API → Fehler-Payload-Format`:
 *  - `type` is an English URI slug, **stable** across translations.
 *  - `title` and `detail` are German end-user texts.
 *  - `errors[]` is used for field-level validation feedback.
 *
 * Every HTTP error response leaves the application through {@link sendProblem}
 * — that is the only place that sets the `application/problem+json`
 * content type. Fastify's `setErrorHandler` and `setNotFoundHandler`
 * funnel everything through here.
 */

export const PROBLEM_BASE = 'https://knusperkiste.local/problems' as const;

export const PROBLEM_TYPES = {
  validationFailed: 'validation-failed',
  recipeNotFound: 'recipe-not-found',
  methodNotAllowed: 'method-not-allowed',
  unsupportedMediaType: 'unsupported-media-type',
  payloadTooLarge: 'payload-too-large',
  databaseUnavailable: 'database-unavailable',
  internalError: 'internal-error',
} as const;
export type ProblemTypeSlug = (typeof PROBLEM_TYPES)[keyof typeof PROBLEM_TYPES];

export interface ProblemFieldError {
  readonly path: string;
  readonly message: string;
}

export interface Problem {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance?: string;
  readonly errors?: readonly ProblemFieldError[];
  readonly retryAfterSeconds?: number;
}

export interface ProblemDescriptor {
  readonly slug: ProblemTypeSlug;
  readonly status: number;
  readonly title: string;
  readonly defaultDetail: string;
}

const DESCRIPTORS: Readonly<Record<ProblemTypeSlug, ProblemDescriptor>> = {
  [PROBLEM_TYPES.validationFailed]: {
    slug: PROBLEM_TYPES.validationFailed,
    status: 400,
    title: 'Eingabe ungültig',
    defaultDetail: 'Die übermittelten Daten erfüllen das erwartete Schema nicht.',
  },
  [PROBLEM_TYPES.recipeNotFound]: {
    slug: PROBLEM_TYPES.recipeNotFound,
    status: 404,
    title: 'Rezept nicht gefunden',
    defaultDetail: 'Es existiert kein Rezept mit der angegebenen ID.',
  },
  [PROBLEM_TYPES.methodNotAllowed]: {
    slug: PROBLEM_TYPES.methodNotAllowed,
    status: 405,
    title: 'Methode nicht erlaubt',
    defaultDetail: 'Diese HTTP-Methode ist auf der angefragten Route nicht zulässig.',
  },
  [PROBLEM_TYPES.unsupportedMediaType]: {
    slug: PROBLEM_TYPES.unsupportedMediaType,
    status: 415,
    title: 'Nicht unterstützter Medientyp',
    defaultDetail: 'Der Request-Content-Type ist für diesen Endpunkt nicht zulässig.',
  },
  [PROBLEM_TYPES.payloadTooLarge]: {
    slug: PROBLEM_TYPES.payloadTooLarge,
    status: 413,
    title: 'Anfrage zu groß',
    defaultDetail: 'Der Request-Body überschreitet das erlaubte Limit.',
  },
  [PROBLEM_TYPES.databaseUnavailable]: {
    slug: PROBLEM_TYPES.databaseUnavailable,
    status: 503,
    title: 'Datenbank nicht erreichbar',
    defaultDetail: 'Die Datenbank ist gerade nicht erreichbar. Bitte versuche es gleich erneut.',
  },
  [PROBLEM_TYPES.internalError]: {
    slug: PROBLEM_TYPES.internalError,
    status: 500,
    title: 'Interner Fehler',
    defaultDetail: 'Ein unerwarteter Fehler ist aufgetreten.',
  },
};

export function describeProblem(slug: ProblemTypeSlug): ProblemDescriptor {
  return DESCRIPTORS[slug];
}

export interface BuildProblemOptions {
  readonly slug: ProblemTypeSlug;
  readonly detail?: string;
  readonly instance?: string;
  readonly errors?: readonly ProblemFieldError[];
  readonly retryAfterSeconds?: number;
}

export function buildProblem(options: BuildProblemOptions): Problem {
  const descriptor = DESCRIPTORS[options.slug];
  const problem: Problem = {
    type: `${PROBLEM_BASE}/${descriptor.slug}`,
    title: descriptor.title,
    status: descriptor.status,
    detail: options.detail ?? descriptor.defaultDetail,
    ...(options.instance !== undefined ? { instance: options.instance } : {}),
    ...(options.errors !== undefined ? { errors: options.errors } : {}),
    ...(options.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: options.retryAfterSeconds }
      : {}),
  };
  return problem;
}

/**
 * Marker class for application-level errors that should be rendered as
 * a Problem Details response. The Fastify error handler unwraps these.
 */
export class ProblemError extends Error {
  public readonly slug: ProblemTypeSlug;
  public readonly detail: string | undefined;
  public readonly errors: readonly ProblemFieldError[] | undefined;
  public readonly retryAfterSeconds: number | undefined;

  constructor(options: {
    slug: ProblemTypeSlug;
    detail?: string;
    errors?: readonly ProblemFieldError[];
    retryAfterSeconds?: number;
    cause?: unknown;
  }) {
    super(options.detail ?? DESCRIPTORS[options.slug].defaultDetail);
    this.name = 'ProblemError';
    this.slug = options.slug;
    this.detail = options.detail;
    this.errors = options.errors;
    this.retryAfterSeconds = options.retryAfterSeconds;
    if (options.cause !== undefined) {
      // Node Error supports `cause` since 16.9; preserve it for logs.
      (this as { cause?: unknown }).cause = options.cause;
    }
  }
}

/**
 * Detect MySQL/MariaDB driver errors that mean "the database is not
 * reachable". These translate to a 503 problem with `Retry-After`.
 *
 * The `mysql2` driver attaches a numeric `code` like `'ECONNREFUSED'`,
 * `'ETIMEDOUT'`, `'PROTOCOL_CONNECTION_LOST'`, `'ER_ACCESS_DENIED_ERROR'`
 * (the last one is auth, not unreachability). We deliberately keep the
 * matcher narrow — anything we don't recognise becomes a 500.
 */
const DB_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
  'PROTOCOL_CONNECTION_LOST',
  'POOL_CLOSED',
  'PROTOCOL_ENQUEUE_HANDSHAKE_TWICE',
]);

export function isDatabaseUnavailableError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const code = (err as { code?: unknown }).code;
  if (typeof code !== 'string') return false;
  return DB_UNAVAILABLE_CODES.has(code);
}
