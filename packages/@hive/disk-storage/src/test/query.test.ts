import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('query(Database, Transaction)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test --------------------------------------------------------------------

      // Assert that `query` returns the expected results.
      expect(
        await storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        { statement: { sql: 'SELECT 1', params: null, method: 'all' }, rows: [{ 1: 1 }] },
      ]);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('query(Database (non-existing), Transaction)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
