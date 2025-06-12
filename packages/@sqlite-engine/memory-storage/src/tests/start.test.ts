import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';

describe('MemoryStorage', () => {
  test('start()', () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `storage.start()` resolves.
    expect(storage.start()).resolves.toBe(storage);
  });

  test('start() (already started)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    // Assert that `storage.start()` resolves.
    expect(storage.start()).resolves.toBe(storage);
  });
});
