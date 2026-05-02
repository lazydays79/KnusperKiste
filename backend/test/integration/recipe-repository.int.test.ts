import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { MariaDbContainer, type StartedMariaDbContainer } from '@testcontainers/mariadb';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { AppEnv } from '../../src/config/env.js';
import { closeDatabase, createDatabase, type Database } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { DrizzleRecipeRepository } from '../../src/db/recipe-repository.js';

/**
 * Integration tests for the real Drizzle repository. They exercise the
 * full SQL path: CRUD, pagination, sort tie-break, filter combinations,
 * charset round-trip for Umlauts.
 *
 * Two execution modes (selected by environment):
 *
 *  1. **Externally provided MariaDB** — when KK_DB_HOST is set, the test
 *     connects to that database directly. This is what CI uses: the
 *     pipeline supplies a `mariadb:11` service container alongside the
 *     test step (see .woodpecker/lint.yaml -> backend-test-coverage),
 *     and Testcontainers is not invoked at all.
 *
 *  2. **Testcontainers** — when KK_DB_HOST is unset (typical local
 *     developer flow), a fresh MariaDB is started via
 *     `@testcontainers/mariadb`. This requires a Docker daemon on the
 *     host.
 *
 * Both modes share the rest of the test body unchanged.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_FOLDER = path.resolve(HERE, '..', '..', 'drizzle');

let container: StartedMariaDbContainer | undefined;
let db: Database;
let repo: DrizzleRecipeRepository;

beforeAll(async () => {
  let dbHost: string;
  let dbPort: number;
  let dbName: string;
  let dbUser: string;
  let dbPassword: string;

  if (process.env.KK_DB_HOST) {
    // CI mode: external MariaDB (e.g. Woodpecker service container).
    dbHost = process.env.KK_DB_HOST;
    dbPort = Number(process.env.KK_DB_PORT ?? 3306);
    dbName = process.env.KK_DB_NAME ?? 'knusperkiste';
    dbUser = process.env.KK_DB_USER ?? 'kk';
    dbPassword = process.env.KK_DB_PASSWORD ?? 'kkpass';
  } else {
    // Local-developer mode: spin up a Testcontainers MariaDB.
    container = await new MariaDbContainer('mariadb:11.4')
      .withDatabase('knusperkiste')
      .withUsername('kk')
      .withUserPassword('kkpass')
      .start();
    dbHost = container.getHost();
    dbPort = container.getPort();
    dbName = container.getDatabase();
    dbUser = container.getUsername();
    dbPassword = container.getUserPassword();
  }

  const env: AppEnv = Object.freeze({
    KK_PORT: 3000,
    KK_HOST: '0.0.0.0',
    KK_LOG_LEVEL: 'fatal',
    KK_HTTP_BODY_LIMIT_BYTES: 1_048_576,
    KK_DB_HOST: dbHost,
    KK_DB_PORT: dbPort,
    KK_DB_NAME: dbName,
    KK_DB_USER: dbUser,
    KK_DB_PASSWORD: dbPassword,
    KK_DB_POOL_MIN: 1,
    KK_DB_POOL_MAX: 4,
    KK_DB_CONNECT_TIMEOUT_MS: 10_000,
    KK_DB_IDLE_TIMEOUT_MS: 30_000,
    OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
    OTEL_SERVICE_NAME: 'knusperkiste-backend',
    NODE_ENV: 'test',
  });

  db = createDatabase(env);
  await runMigrations(db, { migrationsFolder: MIGRATIONS_FOLDER });
  repo = new DrizzleRecipeRepository(db);
}, 120_000);

afterAll(async () => {
  if (db) {
    await closeDatabase(db);
  }
  if (container) {
    await container.stop();
  }
});

beforeEach(async () => {
  await db.$client.query('DELETE FROM recipes');
});

const VALID = {
  name: 'Pommes',
  program: 'AIRFRY' as const,
  fach: 'UNTEN' as const,
  temperatureCelsius: 200,
  durationMinutes: 18,
  additionalNotes: 'Halbzeit schütteln',
};

describe('DrizzleRecipeRepository (Testcontainers MariaDB)', () => {
  it('inserts a recipe and reads it back with the DB-side default lastChanged', async () => {
    const created = await repo.create(VALID);
    expect(created.id).toBeGreaterThan(0);
    expect(created.name).toBe('Pommes');
    expect(created.lastChanged).toBeInstanceOf(Date);

    const found = await repo.findById(created.id);
    expect(found?.name).toBe('Pommes');
    expect(found?.additionalNotes).toBe('Halbzeit schütteln');
  });

  it('round-trips Umlauts losslessly (utf8mb4)', async () => {
    const created = await repo.create({
      ...VALID,
      name: 'Käsespätzle mit Schöberl',
      additionalNotes: 'Für Großmütter geeignet ‒ keine Müsli‼',
    });
    const found = await repo.findById(created.id);
    expect(found?.name).toBe('Käsespätzle mit Schöberl');
    expect(found?.additionalNotes).toBe('Für Großmütter geeignet ‒ keine Müsli‼');
  });

  it('replaces a recipe and bumps lastChanged', async () => {
    const created = await repo.create(VALID);
    await new Promise((r) => setTimeout(r, 5));
    const replaced = await repo.replace(created.id, { ...VALID, name: 'Curly Fries' });
    expect(replaced?.name).toBe('Curly Fries');
    expect(replaced?.lastChanged.getTime()).toBeGreaterThanOrEqual(created.lastChanged.getTime());
  });

  it('replace returns null for an unknown id', async () => {
    expect(await repo.replace(99_999, VALID)).toBeNull();
  });

  it('delete returns true for an existing recipe and false otherwise', async () => {
    const created = await repo.create(VALID);
    expect(await repo.delete(created.id)).toBe(true);
    expect(await repo.delete(created.id)).toBe(false);
  });

  it('count reflects current row count', async () => {
    expect(await repo.count()).toBe(0);
    await repo.create(VALID);
    await repo.create({ ...VALID, name: 'B' });
    expect(await repo.count()).toBe(2);
  });

  it('list applies pagination, filter and tie-break by id desc', async () => {
    // Create 25 recipes with the same lastChanged (forcing the tie-break)
    for (let i = 1; i <= 25; i++) {
      await repo.create({
        ...VALID,
        name: `Recipe-${String(i).padStart(2, '0')}`,
        durationMinutes: 5 + (i % 30),
      });
    }
    const page1 = await repo.list({
      page: 1,
      pageSize: 10,
      sortBy: 'lastChanged',
      order: 'desc',
    });
    expect(page1.total).toBe(25);
    expect(page1.items).toHaveLength(10);
    // Tie-break: highest id first when lastChanged differs only by ms.
    const ids = page1.items.map((r) => r.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
  });

  it('list applies search across name and additional_notes', async () => {
    await repo.create({ ...VALID, name: 'Pommes' });
    await repo.create({ ...VALID, name: 'Brot', additionalNotes: 'auch lecker' });
    const result = await repo.list({
      page: 1,
      pageSize: 10,
      sortBy: 'name',
      order: 'asc',
      q: 'lecker',
    });
    expect(result.total).toBe(1);
    expect(result.items[0]!.name).toBe('Brot');
  });

  it('list applies durationMin / durationMax filters', async () => {
    await repo.create({ ...VALID, name: 'Short', durationMinutes: 10 });
    await repo.create({ ...VALID, name: 'Mid', durationMinutes: 20 });
    await repo.create({ ...VALID, name: 'Long', durationMinutes: 60 });
    const result = await repo.list({
      page: 1,
      pageSize: 10,
      sortBy: 'name',
      order: 'asc',
      durationMin: 15,
      durationMax: 30,
    });
    expect(result.total).toBe(1);
    expect(result.items[0]!.name).toBe('Mid');
  });

  it('list applies program filter', async () => {
    await repo.create({ ...VALID, name: 'A', program: 'AIRFRY' });
    await repo.create({ ...VALID, name: 'B', program: 'BAKE' });
    const result = await repo.list({
      page: 1,
      pageSize: 10,
      sortBy: 'name',
      order: 'asc',
      program: 'BAKE',
    });
    expect(result.total).toBe(1);
    expect(result.items[0]!.program).toBe('BAKE');
  });

  it('escapes LIKE wildcards in q', async () => {
    await repo.create({ ...VALID, name: 'Sale 50% off' });
    await repo.create({ ...VALID, name: 'Salt and pepper' });
    const result = await repo.list({
      page: 1,
      pageSize: 10,
      sortBy: 'name',
      order: 'asc',
      q: '50%',
    });
    expect(result.total).toBe(1);
    expect(result.items[0]!.name).toBe('Sale 50% off');
  });

  it('rejects an over-long name via the repository validator', async () => {
    await expect(repo.create({ ...VALID, name: 'a'.repeat(201) })).rejects.toThrow();
  });
});
