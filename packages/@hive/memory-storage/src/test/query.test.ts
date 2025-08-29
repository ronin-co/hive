import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('query(Database, Transaction)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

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
  });

  test('query(Database (non-existing), Transaction)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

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
  });
});
