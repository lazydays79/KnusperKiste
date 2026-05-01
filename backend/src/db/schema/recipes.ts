import { sql } from 'drizzle-orm';
import { bigint, datetime, mysqlEnum, mysqlTable, smallint, varchar } from 'drizzle-orm/mysql-core';

/**
 * Drizzle-kit's built-in schema loader is CommonJS and cannot resolve
 * `.js`-suffixed ESM-style imports across directories. The values
 * below are therefore duplicated as the source of truth for the
 * **table** layer; the domain layer re-exports them so that route /
 * repository / API code keeps a single import path.
 */
const PROGRAM_VALUES = ['AIRFRY', 'ROAST', 'BAKE', 'GRILL', 'REHEAT', 'DRY', 'PROOF'] as const;
const FACH_VALUES = ['OBEN', 'UNTEN', 'EGAL'] as const;
const NAME_LENGTH = 200;
const NOTES_LENGTH = 4096;

/**
 * Recipe table.
 *
 * Implements the schema documented in `docs/components/backend.md
 * §Persistenz → Entity Beschreibung`. Column names use `snake_case`,
 * the API/code-side names are `camelCase`; the mapping happens here
 * via Drizzle's column-name argument.
 *
 * - `id`: BIGINT UNSIGNED AUTO_INCREMENT, primary key. Drizzle's
 *   `bigint({ mode: 'number' })` exposes the value as a JS `number`,
 *   which is safe up to 2^53. No realistic recipe count comes close.
 * - `last_changed`: DATETIME(3), UTC, written by the backend on every
 *   INSERT/UPDATE. Default and on-update use UTC_TIMESTAMP(3) so that
 *   even a manual SQL update keeps the contract.
 * - `name`: VARCHAR(200). Trim/length validation lives in the API
 *   schema and the repository; the column itself is permissive.
 * - `program`, `fach`: ENUMs. Values come straight from the domain
 *   constants — adding a new program means a new migration.
 * - `temperature_celsius`, `duration_minutes`: SMALLINT UNSIGNED.
 * - `additional_notes`: VARCHAR(4096), nullable.
 *
 * Charset/collation (`utf8mb4` / `utf8mb4_unicode_ci`) is set at the
 * table level. `drizzle-kit` emits the table-level option only —
 * `mysql2` connects with `charset=utf8mb4` to align defaults; see
 * `src/db/client.ts`.
 */
export const recipes = mysqlTable('recipes', {
  id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
  lastChanged: datetime('last_changed', { mode: 'date', fsp: 3 })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`)
    .$onUpdate(() => new Date()),
  name: varchar('name', { length: NAME_LENGTH }).notNull(),
  program: mysqlEnum('program', PROGRAM_VALUES).notNull(),
  fach: mysqlEnum('fach', FACH_VALUES).notNull(),
  temperatureCelsius: smallint('temperature_celsius', { unsigned: true }).notNull(),
  durationMinutes: smallint('duration_minutes', { unsigned: true }).notNull(),
  additionalNotes: varchar('additional_notes', {
    length: NOTES_LENGTH,
  }),
});

/**
 * Re-exports of the values the domain layer needs to mirror.
 * Keeping the constants on the table file means drizzle-kit can load
 * `recipes.ts` standalone without resolving foreign imports.
 */
export const SCHEMA_PROGRAM_VALUES = PROGRAM_VALUES;
export const SCHEMA_FACH_VALUES = FACH_VALUES;
export const SCHEMA_NAME_LENGTH = NAME_LENGTH;
export const SCHEMA_NOTES_LENGTH = NOTES_LENGTH;

export type RecipeRow = typeof recipes.$inferSelect;
export type NewRecipeRow = typeof recipes.$inferInsert;
