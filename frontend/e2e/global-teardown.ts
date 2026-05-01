import type { FullConfig } from '@playwright/test';

export default async function globalTeardown(_config: FullConfig): Promise<void> {
  // No-op for now; container teardown is handled by the CI workflow.
}
