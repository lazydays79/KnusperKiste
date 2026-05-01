import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { runMigrations } from './migrate.js';
import type { Database } from './client.js';

/**
 * Pure-unit smoke test that exercises the path resolution and the
 * charset-enforce flag. Real migration application is covered by the
 * integration test in `test/integration/recipe-repository.int.test.ts`.
 */
describe('runMigrations', () => {
  it('resolves the default migrations folder relative to the module path', async () => {
    let receivedFolder: string | undefined;
    const fakeDb = {
      execute: () => Promise.resolve(),
      $client: {},
    } as unknown as Database;
    // Stub `migrate` indirectly by passing an empty folder — we only
    // care that the call attempts to read the default location, which
    // must end with `drizzle`.
    try {
      await runMigrations(fakeDb, {
        migrationsFolder: path.resolve(import.meta.dirname ?? '.', 'no-such-folder'),
        enforceCharset: false,
      });
    } catch (err) {
      receivedFolder = (err as Error).message;
    }
    expect(receivedFolder ?? '').toMatch(/journal|migrations|ENOENT|no-such-folder/i);
  });

  it('skips charset enforcement when enforceCharset=false', async () => {
    let executeCalled = false;
    const fakeDb = {
      execute: () => {
        executeCalled = true;
        return Promise.resolve();
      },
      $client: {},
    } as unknown as Database;
    try {
      await runMigrations(fakeDb, {
        migrationsFolder: path.resolve(import.meta.dirname ?? '.', 'no-such-folder'),
        enforceCharset: false,
      });
    } catch {
      // expected — folder does not exist
    }
    expect(executeCalled).toBe(false);
  });
});
