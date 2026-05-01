// Global setup for the Playwright suite.
//
// web-frontend.md §E2E-Tests: a real backend is booted against a
// Testcontainers MariaDB. This file documents the wiring; the actual
// backend container is built and run by the same Woodpecker workflow that
// publishes the frontend image (see docs/components/woodpecker-workflow.md).
//
// The function intentionally does the minimum necessary so the file can be
// imported without side-effects when running `pnpm test:e2e` locally
// against an already-running backend on :3000.
import type { FullConfig } from '@playwright/test';

export default async function globalSetup(_config: FullConfig): Promise<void> {
  if (!process.env.KK_E2E_BACKEND_URL) {
    process.env.KK_E2E_BACKEND_URL = 'http://127.0.0.1:3000';
  }
  // Note: container orchestration is intentionally left to the CI workflow.
  // Locally, run `pnpm --filter ../backend run dev` against a MariaDB before
  // invoking `pnpm test:e2e`.
}
