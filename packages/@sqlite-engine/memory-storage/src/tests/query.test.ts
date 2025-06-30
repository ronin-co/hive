import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('query(Selector, Query)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, SQLITE_FIXTURE);

    // Test --------------------------------------------------------------------

    // Assert that `.query(Selector, Query)` returns the expected results.
    expect(
      storage.query<[{ 1: number }]>(selector, {
        statements: ['SELECT 1'],
        transaction: 'DEFERRED',
        raw: false,
      }),
    ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);
  });

  test('query(Selector (non-existing), Query)', async () => {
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

    // Assert that `.query(Selector (non-existing), Query)` rejects with a
    // `ResourceNotFoundError`.
    expect(
      storage.query<[{ 1: number }]>(selector, {
        statements: ['SELECT 1'],
        transaction: 'DEFERRED',
        raw: false,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });
});
