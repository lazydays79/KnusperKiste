import type { FastifyError } from 'fastify';
import { describe, expect, it } from 'vitest';

import { ajvErrorsToFieldErrors, errorToProblem } from './app.js';
import { PROBLEM_BASE } from './api/problem.js';

/**
 * Direct tests for the internal error → problem mapper. Some HTTP
 * status branches (415, 405) are awkward to trigger through Fastify's
 * end-to-end pipeline because the `inject()` helper short-circuits
 * earlier in the stack; we therefore probe `errorToProblem` directly
 * to cover those branches.
 */
describe('errorToProblem — coverage of the explicit status branches', () => {
  it('maps a 405 fastify error to method-not-allowed', () => {
    const fastifyErr = Object.assign(new Error('not allowed'), { statusCode: 405 });
    expect(errorToProblem(fastifyErr, '/x')).toMatchObject({
      type: `${PROBLEM_BASE}/method-not-allowed`,
      status: 405,
    });
  });

  it('maps a 415 fastify error to unsupported-media-type', () => {
    const fastifyErr = Object.assign(new Error('bad type'), { statusCode: 415 });
    expect(errorToProblem(fastifyErr, '/x')).toMatchObject({
      type: `${PROBLEM_BASE}/unsupported-media-type`,
      status: 415,
    });
  });

  it('maps a 404 fastify error to recipe-not-found', () => {
    const fastifyErr = Object.assign(new Error('missing'), { statusCode: 404 });
    expect(errorToProblem(fastifyErr, '/x')).toMatchObject({
      type: `${PROBLEM_BASE}/recipe-not-found`,
      status: 404,
    });
  });

  it('maps a 413 fastify error to payload-too-large', () => {
    const fastifyErr = Object.assign(new Error('big'), { statusCode: 413 });
    expect(errorToProblem(fastifyErr, '/x')).toMatchObject({
      type: `${PROBLEM_BASE}/payload-too-large`,
      status: 413,
    });
  });

  it('maps a generic JS Error to internal-error', () => {
    expect(errorToProblem(new Error('boom'), '/x')).toMatchObject({
      type: `${PROBLEM_BASE}/internal-error`,
      status: 500,
    });
  });
});

describe('ajvErrorsToFieldErrors', () => {
  it('returns undefined when the error has no validation array', () => {
    expect(
      ajvErrorsToFieldErrors({ validation: undefined } as unknown as FastifyError),
    ).toBeUndefined();
  });

  it('returns / and a fallback message when the entry is malformed', () => {
    const err = {
      validation: [{ instancePath: '', message: undefined }],
    } as unknown as FastifyError;
    expect(ajvErrorsToFieldErrors(err)).toEqual([{ path: '/', message: 'ungültiger Wert' }]);
  });

  it('forwards a present instancePath/message unchanged', () => {
    const err = {
      validation: [{ instancePath: '/durationMinutes', message: 'must be >= 5' }],
    } as unknown as FastifyError;
    expect(ajvErrorsToFieldErrors(err)).toEqual([
      { path: '/durationMinutes', message: 'must be >= 5' },
    ]);
  });
});
