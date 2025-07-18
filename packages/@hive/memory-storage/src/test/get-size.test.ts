import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('getSize(Database)', async () => {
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

    // Assert that `getSize` resolves.
    const size = await storage.getSize(selector);

    // Assert that the expected size is returned.
    expect(size).toBe(SQLITE_FIXTURE.length);
  });

  test('getSize(Database (non-existing))', async () => {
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

    // Assert that `getSize` rejects with a `ResourceNotFoundError`.
    expect(storage.getSize(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
