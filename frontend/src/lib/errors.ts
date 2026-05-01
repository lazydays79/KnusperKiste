// web-frontend.md §Fehler-Mapping. Maps backend application/problem+json
// payloads (RFC 9457) to UI behaviour. The `type` URI from the backend
// is a stable english slug — we extract its last path segment and route
// on that.

export interface ProblemDetail {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly instance?: string;
  readonly errors?: ReadonlyArray<{ path?: string; message?: string }>;
  readonly [extension: string]: unknown;
}

export type ProblemSlug =
  | 'validation-failed'
  | 'recipe-not-found'
  | 'database-unavailable'
  | 'unknown';

export interface ApiError {
  readonly status: number;
  readonly slug: ProblemSlug;
  readonly problem: ProblemDetail;
  readonly requestId?: string;
}

export function slugFromProblem(problem: ProblemDetail | undefined): ProblemSlug {
  const type = problem?.type ?? '';
  const last = type.split('/').filter(Boolean).pop();
  if (last === 'validation-failed') return 'validation-failed';
  if (last === 'recipe-not-found') return 'recipe-not-found';
  if (last === 'database-unavailable') return 'database-unavailable';
  return 'unknown';
}

export function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'slug' in value &&
    'status' in value &&
    'problem' in value
  );
}

export class HttpProblemError extends Error implements ApiError {
  readonly status: number;
  readonly slug: ProblemSlug;
  readonly problem: ProblemDetail;
  readonly requestId?: string;

  constructor(status: number, problem: ProblemDetail, requestId?: string) {
    super(problem.title ?? problem.detail ?? `HTTP ${status}`);
    this.name = 'HttpProblemError';
    this.status = status;
    this.slug = slugFromProblem(problem);
    this.problem = problem;
    if (requestId !== undefined) {
      this.requestId = requestId;
    }
  }
}

export interface FieldError {
  readonly path: string;
  readonly message: string;
}

export function extractFieldErrors(problem: ProblemDetail): FieldError[] {
  if (!problem.errors || !Array.isArray(problem.errors)) return [];
  return problem.errors
    .filter((e): e is { path: string; message: string } =>
      typeof e?.path === 'string' && typeof e?.message === 'string',
    )
    .map((e) => ({ path: e.path, message: e.message }));
}
