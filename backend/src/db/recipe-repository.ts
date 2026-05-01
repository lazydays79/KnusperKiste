import { and, asc, count, desc, eq, gte, like, lte, or, type SQL } from 'drizzle-orm';

import {
  normalizeAdditionalNotes,
  normalizeName,
  type Fach,
  type ListFilters,
  type ListResult,
  type Order,
  type Program,
  type Recipe,
  type RecipeInput,
  type SortBy,
} from '../domain/recipe.js';
import type { Database } from './client.js';
import { recipes, type RecipeRow } from './schema/recipes.js';

/**
 * Error raised by the repository when the caller-provided value violates
 * the documented length/format constraints (e.g. an over-long name).
 *
 * The route handler maps this to a `validation-failed` problem response
 * so that the caller receives a structured error.
 */
export class RecipeValidationError extends Error {
  public readonly path: string;
  public readonly reason: 'tooLong' | 'empty' | 'invalid';

  constructor(path: string, reason: RecipeValidationError['reason'], message: string) {
    super(message);
    this.name = 'RecipeValidationError';
    this.path = path;
    this.reason = reason;
  }
}

/**
 * Repository abstraction shared by routes and tests. Real persistence
 * uses {@link DrizzleRecipeRepository}; tests can swap in an in-memory
 * fake without booting Testcontainers.
 */
export interface RecipeRepository {
  list(filters: ListFilters): Promise<ListResult>;
  findById(id: number): Promise<Recipe | null>;
  create(input: RecipeInput): Promise<Recipe>;
  replace(id: number, input: RecipeInput): Promise<Recipe | null>;
  delete(id: number): Promise<boolean>;
  count(): Promise<number>;
}

/** Map a Drizzle row to the canonical API/domain Recipe. */
export function rowToRecipe(row: RecipeRow): Recipe {
  return {
    id: row.id,
    lastChanged: row.lastChanged,
    name: row.name,
    program: row.program,
    fach: row.fach,
    temperatureCelsius: row.temperatureCelsius,
    durationMinutes: row.durationMinutes,
    additionalNotes: row.additionalNotes ?? null,
  };
}

/**
 * Validate and normalize a `RecipeInput`, returning the values ready to
 * be inserted/updated. Throws {@link RecipeValidationError} on failure.
 *
 * The HTTP layer already enforces the schema, but enforcing the same
 * rules here keeps the repository safe to use directly and makes
 * `additionalNotes` trim/empty handling deterministic — the column
 * stores either a non-empty trimmed string or `NULL`.
 */
export function normalizeInput(input: RecipeInput): {
  readonly name: string;
  readonly program: Program;
  readonly fach: Fach;
  readonly temperatureCelsius: number;
  readonly durationMinutes: number;
  readonly additionalNotes: string | null;
} {
  const name = normalizeName(input.name);
  if (name === null) {
    throw new RecipeValidationError(
      '/name',
      'empty',
      'Der Name darf nach Trim weder leer noch länger als 200 Zeichen sein.',
    );
  }
  const additionalNotes = normalizeAdditionalNotes(input.additionalNotes);
  if (additionalNotes === undefined) {
    throw new RecipeValidationError(
      '/additionalNotes',
      'tooLong',
      'Die zusätzlichen Hinweise dürfen höchstens 4096 Zeichen lang sein.',
    );
  }
  return {
    name,
    program: input.program,
    fach: input.fach,
    temperatureCelsius: input.temperatureCelsius,
    durationMinutes: input.durationMinutes,
    additionalNotes,
  };
}

/**
 * Build the WHERE clauses for the list endpoint, mirroring the documented
 * filter parameters. Returned as `undefined` when no filter is active so
 * Drizzle does not append a `WHERE 1=1`-style noop.
 */
export function buildListWhere(filters: ListFilters): SQL | undefined {
  const conditions: SQL[] = [];

  if (filters.q !== undefined && filters.q.length > 0) {
    // Substring match, case-insensitive, on `name` OR `additional_notes`.
    // utf8mb4_unicode_ci collation makes LIKE case-insensitive natively;
    // we still escape the LIKE wildcards in the user input.
    const escaped = filters.q.replace(/[\\%_]/g, (ch) => `\\${ch}`);
    const pattern = `%${escaped}%`;
    const likeName = like(recipes.name, pattern);
    const likeNotes = like(recipes.additionalNotes, pattern);
    const combined = or(likeName, likeNotes);
    if (combined !== undefined) conditions.push(combined);
  }

  if (filters.program !== undefined) {
    conditions.push(eq(recipes.program, filters.program));
  }
  if (filters.durationMin !== undefined) {
    conditions.push(gte(recipes.durationMinutes, filters.durationMin));
  }
  if (filters.durationMax !== undefined) {
    conditions.push(lte(recipes.durationMinutes, filters.durationMax));
  }

  if (conditions.length === 0) return undefined;
  if (conditions.length === 1) return conditions[0];
  return and(...conditions);
}

/**
 * Build the ORDER BY columns for the list endpoint, applying the
 * documented deterministic tie-breaker on `id desc`.
 */
export function buildListOrderBy(sortBy: SortBy, order: Order): readonly SQL[] {
  const direction = order === 'asc' ? asc : desc;
  const primary = sortBy === 'name' ? direction(recipes.name) : direction(recipes.lastChanged);
  return [primary, desc(recipes.id)];
}

export class DrizzleRecipeRepository implements RecipeRepository {
  constructor(private readonly db: Database) {}

  async list(filters: ListFilters): Promise<ListResult> {
    const where = buildListWhere(filters);
    const orderBy = buildListOrderBy(filters.sortBy, filters.order);
    const offset = (filters.page - 1) * filters.pageSize;

    const itemsQuery = this.db
      .select()
      .from(recipes)
      .orderBy(...orderBy)
      .limit(filters.pageSize)
      .offset(offset);
    const totalQuery = this.db.select({ value: count() }).from(recipes);

    const [items, totalRows] = await Promise.all([
      where !== undefined ? itemsQuery.where(where) : itemsQuery,
      where !== undefined ? totalQuery.where(where) : totalQuery,
    ]);

    const total = totalRows[0]?.value ?? 0;
    return {
      items: items.map(rowToRecipe),
      page: filters.page,
      pageSize: filters.pageSize,
      total,
    };
  }

  async findById(id: number): Promise<Recipe | null> {
    const rows = await this.db.select().from(recipes).where(eq(recipes.id, id)).limit(1);
    const row = rows[0];
    return row ? rowToRecipe(row) : null;
  }

  async create(input: RecipeInput): Promise<Recipe> {
    const normalized = normalizeInput(input);
    const [header] = await this.db.insert(recipes).values({
      name: normalized.name,
      program: normalized.program,
      fach: normalized.fach,
      temperatureCelsius: normalized.temperatureCelsius,
      durationMinutes: normalized.durationMinutes,
      additionalNotes: normalized.additionalNotes,
    });
    // mysql2 returns the auto-incremented id under `insertId`. We re-read
    // the row so the `last_changed` value reflects the DB-side default
    // exactly (no client clock drift).
    const insertId = header.insertId;
    const created = await this.findById(insertId);
    /* v8 ignore next 5 */
    // untested(unreachable): MySQL/MariaDB always returns the row we just
    // inserted within the same connection; a missing row would mean the
    // pool routed the SELECT to a replica, which our single-DB setup
    // does not do. Defensive throw to avoid an unsafe `!`.
    if (created === null) {
      throw new Error('inserted recipe vanished before re-read');
    }
    return created;
  }

  async replace(id: number, input: RecipeInput): Promise<Recipe | null> {
    const normalized = normalizeInput(input);
    const [header] = await this.db
      .update(recipes)
      .set({
        name: normalized.name,
        program: normalized.program,
        fach: normalized.fach,
        temperatureCelsius: normalized.temperatureCelsius,
        durationMinutes: normalized.durationMinutes,
        additionalNotes: normalized.additionalNotes,
        // `$onUpdate` already bumps `last_changed`; we set it explicitly
        // too so the test fakes do not need to special-case Drizzle.
        lastChanged: new Date(),
      })
      .where(eq(recipes.id, id));
    if (header.affectedRows === 0) return null;
    return this.findById(id);
  }

  async delete(id: number): Promise<boolean> {
    const [header] = await this.db.delete(recipes).where(eq(recipes.id, id));
    return header.affectedRows > 0;
  }

  async count(): Promise<number> {
    const rows = await this.db.select({ value: count() }).from(recipes);
    return rows[0]?.value ?? 0;
  }
}
