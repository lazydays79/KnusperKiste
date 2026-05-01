import { describe, expect, it } from 'vitest';

import { createRecipeMetrics } from './metrics.js';

/**
 * backend.md §Observability → Signale:
 *  recipes_total (Gauge), http_requests_total (Counter mit Labels
 *  route/method/status). `route` ist das Fastify-Routenmuster, nicht
 *  der konkrete Pfad.
 */
describe('createRecipeMetrics', () => {
  it('exposes setRecipeCount/currentRecipeCount as a sane no-op when OTel is inactive', () => {
    const metrics = createRecipeMetrics();
    expect(metrics.currentRecipeCount()).toBe(0);
    metrics.setRecipeCount(5);
    expect(metrics.currentRecipeCount()).toBe(5);
  });

  it('accepts request observations without throwing when no exporter is configured', () => {
    const metrics = createRecipeMetrics();
    expect(() =>
      metrics.recordRequest({
        method: 'GET',
        routePattern: '/api/v1/recipes/:id',
        statusCode: 200,
      }),
    ).not.toThrow();
  });
});
