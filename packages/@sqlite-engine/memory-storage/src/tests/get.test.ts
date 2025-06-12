import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Database, ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { SQLITE_FIXTURE } from '@sqlite-engine/sdk';

describe('MemoryStorage', () => {
  test('get(Selector)', async () => {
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

    // Assert that `storage.get(selector)` resolves.
    const resource = await storage.get(selector);

    // Assert that a Database is resolved.
    expect(resource).toBeInstanceOf(Database);

    // Assert that the key of the resolved Resource matches the expected key.
    expect(resource.key).toEqual(selector.key);
  });

  test('get(Selector (non-existing))', async () => {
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

    // Assert that `.get(Selector (non-existing))` throws a
    // `ResourceNotFoundError`.
    expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
