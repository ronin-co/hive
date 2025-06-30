import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('free(Selector)', async () => {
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

    // Assert that `.free(Selector)` resolves.
    await storage.free(selector);

    // Ensure that the Resource still exists.
    expect(storage.has(selector)).resolves.toBe(true);
  });

  test('free(Selector (non-existing))', async () => {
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

    // Assert that `.free(Selector (non-existing))` resolves.
    await storage.free(selector);
  });
});
