import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, SQLITE_FIXTURE, Selector } from '@sqlite-engine/sdk';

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
