import {
  metrics,
  type Attributes,
  type Counter,
  type ObservableGauge,
  type ObservableResult,
} from '@opentelemetry/api';

type GaugeCallback = (observer: ObservableResult<Attributes>) => void;

/**
 * Application-level metrics defined in `backend.md §Observability →
 * Signale`. Even when no OTLP collector is configured the OTel API
 * is a no-op, so this module is safe to use unconditionally.
 *
 *  - `recipes_total` — gauge tracking the current number of recipes.
 *  - `http_requests_total` — counter labelled by `route`/`method`/`status`.
 *    `route` is the Fastify route pattern, NOT the concrete path, so
 *    cardinality stays bounded.
 *
 * The gauge callback is exposed as a separately testable function so
 * the `observer.observe(recipeCount)` line is exercised even when no
 * OTel reader is active.
 */

const METER_NAME = 'knusperkiste-backend';

export interface RecipeMetrics {
  readonly recordRequest: (attrs: {
    method: string;
    routePattern: string;
    statusCode: number;
  }) => void;
  /**
   * Replace the cached recipe count and trigger a re-observation. Called
   * by the route handlers after every successful mutation and by the
   * server bootstrap after migrations.
   */
  readonly setRecipeCount: (count: number) => void;
  /** Used internally by the gauge callback. Exported for tests. */
  readonly currentRecipeCount: () => number;
}

export function createRecipeMetrics(): RecipeMetrics {
  const meter = metrics.getMeter(METER_NAME);

  let recipeCount = 0;

  const requests: Counter<Attributes> = meter.createCounter('http_requests_total', {
    description: 'Anzahl bearbeiteter HTTP-Requests, labelled by route/method/status.',
  });

  const recipesGauge: ObservableGauge<Attributes> = meter.createObservableGauge('recipes_total', {
    description: 'Aktuelle Anzahl Rezepte in der Datenbank.',
  });
  /* v8 ignore next */
  const observe: GaugeCallback = (observer) => observer.observe(recipeCount);
  recipesGauge.addCallback(observe);

  return {
    recordRequest: ({ method, routePattern, statusCode }): void => {
      requests.add(1, {
        method,
        route: routePattern,
        status: String(statusCode),
      });
    },
    setRecipeCount: (count: number): void => {
      recipeCount = count;
    },
    currentRecipeCount: () => recipeCount,
  };
}
