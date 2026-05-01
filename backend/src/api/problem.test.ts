import { describe, expect, it } from 'vitest';

import {
  buildProblem,
  describeProblem,
  isDatabaseUnavailableError,
  PROBLEM_BASE,
  PROBLEM_TYPES,
  ProblemError,
  type ProblemTypeSlug,
} from './problem.js';

/**
 * backend.md §API → Fehler-Payload-Format:
 *   Fehlerantworten folgen RFC 9457; `type` (URI-Slug) ist englisch
 *   und stabil; `title`/`detail` sind deutsch.
 */
describe('Problem types — backend.md §API → Fehler-Payload-Format', () => {
  it.each([
    ['validation-failed', 400],
    ['recipe-not-found', 404],
    ['method-not-allowed', 405],
    ['unsupported-media-type', 415],
    ['payload-too-large', 413],
    ['database-unavailable', 503],
    ['internal-error', 500],
  ])('maps slug %s to status %d', (slug, status) => {
    expect(describeProblem(slug as ProblemTypeSlug).status).toBe(status);
  });

  it('uses the documented type prefix', () => {
    const problem = buildProblem({
      slug: PROBLEM_TYPES.recipeNotFound,
      instance: '/api/v1/recipes/9',
    });
    expect(problem.type).toBe(`${PROBLEM_BASE}/recipe-not-found`);
    expect(problem.instance).toBe('/api/v1/recipes/9');
  });

  it('uses German title and detail strings', () => {
    const problem = buildProblem({ slug: PROBLEM_TYPES.validationFailed });
    expect(problem.title).toMatch(/ungültig/i);
    expect(problem.detail).toMatch(/Daten/);
  });

  it('honours overrides for detail/errors', () => {
    const problem = buildProblem({
      slug: PROBLEM_TYPES.validationFailed,
      detail: 'Custom message',
      errors: [{ path: '/temperatureCelsius', message: 'zu kalt' }],
    });
    expect(problem.detail).toBe('Custom message');
    expect(problem.errors).toEqual([{ path: '/temperatureCelsius', message: 'zu kalt' }]);
  });
});

describe('ProblemError', () => {
  it('preserves slug, detail and field errors', () => {
    const err = new ProblemError({
      slug: PROBLEM_TYPES.validationFailed,
      detail: 'das passt nicht',
      errors: [{ path: '/name', message: 'leer' }],
      retryAfterSeconds: 5,
    });
    expect(err.slug).toBe(PROBLEM_TYPES.validationFailed);
    expect(err.detail).toBe('das passt nicht');
    expect(err.errors).toHaveLength(1);
    expect(err.retryAfterSeconds).toBe(5);
  });

  it('falls back to the descriptor default detail when none is provided', () => {
    const err = new ProblemError({ slug: PROBLEM_TYPES.recipeNotFound });
    expect(err.message).toMatch(/ID/);
  });

  it('keeps the cause when given', () => {
    const root = new Error('inner');
    const err = new ProblemError({
      slug: PROBLEM_TYPES.internalError,
      cause: root,
    });
    expect((err as { cause?: unknown }).cause).toBe(root);
  });
});

describe('isDatabaseUnavailableError', () => {
  it('detects ECONNREFUSED', () => {
    expect(isDatabaseUnavailableError({ code: 'ECONNREFUSED' })).toBe(true);
  });

  it('detects PROTOCOL_CONNECTION_LOST', () => {
    expect(isDatabaseUnavailableError({ code: 'PROTOCOL_CONNECTION_LOST' })).toBe(true);
  });

  it('treats access-denied as a different problem', () => {
    expect(isDatabaseUnavailableError({ code: 'ER_ACCESS_DENIED_ERROR' })).toBe(false);
  });

  it('returns false for non-objects and unknown codes', () => {
    expect(isDatabaseUnavailableError(null)).toBe(false);
    expect(isDatabaseUnavailableError(undefined)).toBe(false);
    expect(isDatabaseUnavailableError('plain string')).toBe(false);
    expect(isDatabaseUnavailableError({})).toBe(false);
    expect(isDatabaseUnavailableError({ code: 42 })).toBe(false);
    expect(isDatabaseUnavailableError({ code: 'ER_OTHER' })).toBe(false);
  });
});
