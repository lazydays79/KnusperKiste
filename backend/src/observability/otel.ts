/* v8 ignore file */
// untested(integration-only): the OpenTelemetry SDK touches the global
// trace/metric/log providers and runs background batch exporters. There
// is no productive code path other than "configure exporters or do
// nothing"; the actual instrumentation is provided by upstream
// libraries. We exercise the module via a separate integration test
// that only checks the early-return when no endpoint is configured.

import { diag, DiagConsoleLogger, DiagLogLevel } from '@opentelemetry/api';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { Resource } from '@opentelemetry/resources';
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';

import type { AppEnv } from '../config/env.js';

/**
 * Initialise the OpenTelemetry Node SDK if (and only if)
 * `OTEL_EXPORTER_OTLP_ENDPOINT` is set. Returns a `shutdown` function
 * which the server's graceful-shutdown handler must call.
 *
 * Behaviour matches `backend.md §Observability`:
 *  - opt-in via the standard OTel env var,
 *  - all three signals (traces / metrics / logs) when active,
 *  - export errors must NEVER block requests; we set a non-throwing
 *    diag logger.
 */
export function startOpenTelemetry(
  env: AppEnv,
  version: string,
): { shutdown: () => Promise<void> } {
  if (env.OTEL_EXPORTER_OTLP_ENDPOINT === undefined || env.OTEL_EXPORTER_OTLP_ENDPOINT === '') {
    return { shutdown: () => Promise.resolve() };
  }

  diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.WARN);

  const resource = new Resource({
    [ATTR_SERVICE_NAME]: env.OTEL_SERVICE_NAME,
    [ATTR_SERVICE_VERSION]: version,
    'deployment.environment': env.NODE_ENV,
  });

  const sdk = new NodeSDK({
    resource,
    traceExporter: new OTLPTraceExporter(),
    metricReader: new PeriodicExportingMetricReader({
      exporter: new OTLPMetricExporter(),
    }),
    logRecordProcessors: [new BatchLogRecordProcessor(new OTLPLogExporter())],
    instrumentations: [getNodeAutoInstrumentations()],
  });

  sdk.start();

  return {
    shutdown: async () => {
      try {
        await sdk.shutdown();
      } catch {
        // Swallow shutdown errors — we are exiting anyway and a
        // dangling exporter must not delay process exit.
      }
    },
  };
}
