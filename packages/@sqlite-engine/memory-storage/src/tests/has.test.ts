import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Selector } from '@sqlite-engine/sdk';

describe('MemoryStorage', () => {
  test('has(Selector)', async () => {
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

    // Assert that `.has(Selector)` resolves.
    const has = await storage.has(selector);

    // Assert that the expected result is returned.
    expect(has).toBe(true);
  });

  test('has(Selector (non-existing))', async () => {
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

    // Assert that `.has(Selector (non-existing))` resolves.
    const has = await storage.has(selector);

    // Assert that the expected result is returned.
    expect(has).toBe(false);
  });
});
