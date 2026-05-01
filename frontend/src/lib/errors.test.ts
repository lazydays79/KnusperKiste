import { describe, expect, it } from 'vitest';
import {
  HttpProblemError,
  extractFieldErrors,
  isApiError,
  slugFromProblem,
} from './errors';

describe('errors', () => {
  it('slugFromProblem extracts the slug from the type URI', () => {
    expect(slugFromProblem({ type: 'https://x/errors/validation-failed' })).toBe('validation-failed');
    expect(slugFromProblem({ type: 'https://x/errors/recipe-not-found' })).toBe('recipe-not-found');
    expect(slugFromProblem({ type: 'https://x/errors/database-unavailable' })).toBe('database-unavailable');
    expect(slugFromProblem({ type: 'https://x/errors/something-else' })).toBe('unknown');
    expect(slugFromProblem(undefined)).toBe('unknown');
    expect(slugFromProblem({})).toBe('unknown');
  });

  it('isApiError narrows on duck-typed instances', () => {
    expect(isApiError(null)).toBe(false);
    expect(isApiError({})).toBe(false);
    expect(isApiError({ status: 1, slug: 'unknown', problem: {} })).toBe(true);
  });

  it('HttpProblemError carries status, slug, and request id', () => {
    const err = new HttpProblemError(
      503,
      { type: 'https://x/errors/database-unavailable', detail: 'down' },
      'req-abc',
    );
    expect(err.status).toBe(503);
    expect(err.slug).toBe('database-unavailable');
    expect(err.requestId).toBe('req-abc');
    expect(err.message).toContain('down');
  });

  it('HttpProblemError falls back when neither title nor detail are set', () => {
    const err = new HttpProblemError(500, {});
    expect(err.message).toContain('500');
    expect(err.requestId).toBeUndefined();
  });

  it('extractFieldErrors filters malformed entries', () => {
    expect(extractFieldErrors({})).toEqual([]);
    expect(
      extractFieldErrors({
        errors: [
          { path: 'name', message: 'required' },
          { path: 'x' } as unknown as { path: string; message: string },
          { message: 'no path' } as unknown as { path: string; message: string },
        ],
      }),
    ).toEqual([{ path: 'name', message: 'required' }]);
  });
});
