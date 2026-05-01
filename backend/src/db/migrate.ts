import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/mysql2/migrator';

import type { Database } from './client.js';

/**
 * Path to the directory containing the SQL migration files generated
 * by `pnpm db:generate`. Keeping this resolved relative to the module
 * means the same code works in `tsx` (ESM source) and after `tsc`
 * compilation (`dist/db/migrate.js`) — both end up two levels above the
 * `drizzle/` directory at the project root, and the Docker image
 * preserves that layout. Tests pass an explicit folder to side-step
 * this path resolution.
 */
/* v8 ignore next 4 */
// untested(path-resolution): in the test runner this resolves to
// somewhere inside the source tree, not to a real migrations folder.
// The integration test passes an explicit folder so the production
// path is exercised end-to-end via the Docker image, not the tests.
function defaultMigrationsFolder(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, '..', '..', 'drizzle');
}

export interface RunMigrationsOptions {
  readonly migrationsFolder?: string;
  /**
   * If `false`, the post-migration charset enforcement is skipped.
   * Defaults to `true`. Used by tests to verify the migrations alone.
   */
  readonly enforceCharset?: boolean;
}

/**
 * Apply all pending Drizzle migrations and then ensure the `recipes`
 * table is using `utf8mb4` / `utf8mb4_unicode_ci`.
 *
 * `backend.md §Persistenz` mandates utf8mb4 + utf8mb4_unicode_ci.
 * drizzle-kit cannot emit a `DEFAULT CHARSET` option on `CREATE TABLE`,
 * so we run a follow-up `ALTER TABLE … CONVERT TO CHARACTER SET …`
 * here. The statement is idempotent — re-running it on an already-
 * converted table is a no-op for MariaDB/MySQL — so calling it after
 * every migration run is safe.
 *
 * Throws on failure so the caller can exit with a non-zero code.
 */
export async function runMigrations(
  db: Database,
  options: RunMigrationsOptions = {},
): Promise<void> {
  const folder = options.migrationsFolder ?? defaultMigrationsFolder();
  await migrate(db, { migrationsFolder: folder });
  if (options.enforceCharset !== false) {
    await db.execute(
      sql`ALTER TABLE \`recipes\` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  }
}
