import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { Selector } from '@hive/sdk/selector';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('free(Database)', async () => {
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

    // Assert that `free` resolves.
    await storage.free(selector);

    // Ensure that the Resource still exists.
    expect(await storage.has(selector)).toBe(true);
  });

  test('free(Database (non-existing))', async () => {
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

    // Assert that `free` resolves.
    await storage.free(selector);
  });

  test('free(Namespace)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    // Test --------------------------------------------------------------------

    // Assert that `free` resolves.
    await storage.free(selector);

    // Ensure that the Resource still exists.
    expect(await storage.has(selector)).toBe(true);
  });

  test('free(Namespace (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `free` resolves.
    await storage.free(selector);
  });
});
