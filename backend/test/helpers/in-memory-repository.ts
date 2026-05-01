import { normalizeAdditionalNotes, normalizeName } from '../../src/domain/recipe.js';
import type { ListFilters, ListResult, Recipe, RecipeInput } from '../../src/domain/recipe.js';
import { RecipeValidationError, type RecipeRepository } from '../../src/db/recipe-repository.js';

/**
 * Tiny in-memory implementation of {@link RecipeRepository}. Mirrors the
 * documented behaviour of the real Drizzle repository — same trim
 * semantics, same deterministic tie-break — but stores rows in a Map.
 *
 * Used by HTTP and metrics tests so they can assert against deterministic
 * data without booting Testcontainers.
 */
export class InMemoryRecipeRepository implements RecipeRepository {
  private nextId = 1;
  private readonly rows = new Map<number, Recipe>();
  /**
   * Set by tests to make the repository reject the next call. Cleared
   * automatically once consumed.
   */
  public failNextWith: Error | null = null;

  list(filters: ListFilters): Promise<ListResult> {
    if (this.failNextWith) {
      const err = this.failNextWith;
      this.failNextWith = null;
      return Promise.reject(err);
    }
    let items = Array.from(this.rows.values());
    if (filters.q !== undefined && filters.q.length > 0) {
      const q = filters.q.toLowerCase();
      items = items.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          (r.additionalNotes !== null && r.additionalNotes.toLowerCase().includes(q)),
      );
    }
    if (filters.program !== undefined) {
      items = items.filter((r) => r.program === filters.program);
    }
    if (filters.durationMin !== undefined) {
      items = items.filter((r) => r.durationMinutes >= (filters.durationMin ?? 0));
    }
    if (filters.durationMax !== undefined) {
      items = items.filter((r) => r.durationMinutes <= (filters.durationMax ?? Infinity));
    }
    items.sort((a, b) => {
      const dir = filters.order === 'asc' ? 1 : -1;
      const primary =
        filters.sortBy === 'name'
          ? a.name.localeCompare(b.name)
          : a.lastChanged.getTime() - b.lastChanged.getTime();
      if (primary !== 0) return primary * dir;
      // tie-break: id desc
      return b.id - a.id;
    });
    const total = items.length;
    const start = (filters.page - 1) * filters.pageSize;
    const page = items.slice(start, start + filters.pageSize);
    return Promise.resolve({
      items: page,
      page: filters.page,
      pageSize: filters.pageSize,
      total,
    });
  }

  findById(id: number): Promise<Recipe | null> {
    return Promise.resolve(this.rows.get(id) ?? null);
  }

  create(input: RecipeInput): Promise<Recipe> {
    const validated = this.validate(input);
    const id = this.nextId++;
    const recipe: Recipe = {
      id,
      lastChanged: new Date(),
      ...validated,
    };
    this.rows.set(id, recipe);
    return Promise.resolve(recipe);
  }

  replace(id: number, input: RecipeInput): Promise<Recipe | null> {
    const validated = this.validate(input);
    if (!this.rows.has(id)) return Promise.resolve(null);
    const recipe: Recipe = {
      id,
      lastChanged: new Date(),
      ...validated,
    };
    this.rows.set(id, recipe);
    return Promise.resolve(recipe);
  }

  delete(id: number): Promise<boolean> {
    return Promise.resolve(this.rows.delete(id));
  }

  count(): Promise<number> {
    return Promise.resolve(this.rows.size);
  }

  /** Direct seeding helper for tests. Bypasses validation. */
  seed(recipe: Recipe): void {
    this.rows.set(recipe.id, recipe);
    if (recipe.id >= this.nextId) this.nextId = recipe.id + 1;
  }

  private validate(input: RecipeInput): {
    name: string;
    program: Recipe['program'];
    fach: Recipe['fach'];
    temperatureCelsius: number;
    durationMinutes: number;
    additionalNotes: string | null;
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
}
