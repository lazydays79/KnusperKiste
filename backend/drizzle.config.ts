import type { Config } from 'drizzle-kit';

/**
 * drizzle-kit configuration.
 *
 * Used by `pnpm db:generate` to produce versioned SQL migrations under
 * `backend/drizzle/` from the schema source of truth in
 * `src/db/schema/index.ts`.
 *
 * `drizzle-kit generate` does NOT contact the database — it only diffs
 * the TypeScript schema against the previous migration snapshot. Newer
 * drizzle-kit versions still require `dbCredentials` to be present, so
 * we provide non-functional placeholders. They are intentionally
 * unusable: any attempt to run a real DB command (`migrate`, `push`)
 * would fail loudly. Real connection data lives in environment
 * variables and is loaded via `src/config/env.ts` at runtime.
 */
export default {
  schema: './src/db/schema/recipes.ts',
  out: './drizzle',
  dialect: 'mysql',
  dbCredentials: {
    host: 'unused.invalid',
    port: 0,
    user: 'unused',
    password: 'unused',
    database: 'unused',
  },
} satisfies Config;
