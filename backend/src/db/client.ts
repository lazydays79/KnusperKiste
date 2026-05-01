import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';

import type { AppEnv } from '../config/env.js';
import * as schema from './schema/index.js';

export type Database = MySql2Database<typeof schema> & { readonly $client: mysql.Pool };

export interface CreateDatabaseOptions {
  /** Lets tests inject a pre-configured pool (e.g. against Testcontainers). */
  readonly pool?: mysql.Pool;
}

/**
 * Build a Drizzle client backed by a `mysql2` connection pool, configured
 * from validated app environment.
 *
 * Pool defaults (Min 1 / Max 10 / Connect 10 s / Idle 30 s) are documented
 * and confirmed in `backend.md §Konfiguration & Secrets`. The `mysql2`
 * driver does not implement an explicit minimum pool size; the
 * `KK_DB_POOL_MIN` value is reserved for future use and currently a no-op.
 *
 * The connection's session is set to `utf8mb4` to match the schema
 * collation and avoid mojibake on Umlauts in recipe names.
 */
export function createDatabase(env: AppEnv, options: CreateDatabaseOptions = {}): Database {
  const pool =
    options.pool ??
    mysql.createPool({
      host: env.KK_DB_HOST,
      port: env.KK_DB_PORT,
      database: env.KK_DB_NAME,
      user: env.KK_DB_USER,
      password: env.KK_DB_PASSWORD,
      connectionLimit: env.KK_DB_POOL_MAX,
      connectTimeout: env.KK_DB_CONNECT_TIMEOUT_MS,
      idleTimeout: env.KK_DB_IDLE_TIMEOUT_MS,
      waitForConnections: true,
      charset: 'utf8mb4',
      timezone: 'Z',
      dateStrings: false,
      supportBigNumbers: true,
      bigNumberStrings: false,
    });

  return drizzle(pool, { schema, mode: 'default' });
}

/**
 * Close the underlying connection pool. Used by the graceful shutdown
 * handler in `src/server.ts`.
 */
export async function closeDatabase(db: Database): Promise<void> {
  await db.$client.end();
}
