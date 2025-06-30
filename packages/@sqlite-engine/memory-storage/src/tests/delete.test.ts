import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('delete(Selector)', async () => {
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

    // Assert that `.delete(Selector)` resolves.
    await storage.delete(selector);
  });

  test('delete(Selector (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Assert that `.delete(Selector (non-existing))` throws a
    // `ResourceNotFoundError`.
    expect(storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
