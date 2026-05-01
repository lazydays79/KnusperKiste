import { defineConfig } from 'vitest/config';

/**
 * Vitest configuration for the Knusperkiste backend.
 *
 * Two projects:
 *  - "unit": fast, no external dependencies (default for `pnpm test`).
 *  - "integration": uses Testcontainers (`@testcontainers/mariadb`),
 *    requires a Docker daemon. Runs only when explicitly requested
 *    (`pnpm test:integration`) or together with coverage in CI.
 *
 * Coverage is enforced at >= 95 % line and branch (AGENTS.md).
 */
export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts', 'test/unit/**/*.test.ts'],
          exclude: ['src/**/*.int.test.ts', 'test/integration/**/*'],
          environment: 'node',
          globals: false,
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['src/**/*.int.test.ts', 'test/integration/**/*.test.ts'],
          environment: 'node',
          globals: false,
          // Testcontainers can take a while on first pull.
          testTimeout: 120_000,
          hookTimeout: 120_000,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.test.ts',
        'src/**/*.int.test.ts',
        'src/server.ts',
        'src/db/migrate-cli.ts',
        'src/observability/otel.ts',
        'src/**/*.d.ts',
      ],
      thresholds: {
        lines: 95,
        branches: 95,
        functions: 95,
        statements: 95,
      },
      all: true,
    },
  },
});
