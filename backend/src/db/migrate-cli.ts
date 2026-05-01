/* v8 ignore file */
// untested(cli-glue): tiny entry point that wires together env loading,
// the database client, and runMigrations(). The real migration logic
// lives in `runMigrations()` and is exercised via the integration test
// against a Testcontainers MariaDB.

import { loadEnv } from '../config/env.js';
import { closeDatabase, createDatabase } from './client.js';
import { runMigrations } from './migrate.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const db = createDatabase(env);
  try {
    await runMigrations(db);
  } finally {
    await closeDatabase(db);
  }
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error('migration failed:', err);
  process.exit(1);
});
