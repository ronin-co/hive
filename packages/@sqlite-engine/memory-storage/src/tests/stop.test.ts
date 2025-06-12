import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';

describe('MemoryStorage', () => {
  test('stop()', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    // Assert that `storage.stop()` resolves.
    expect(storage.stop()).resolves.toBe(storage);
  });

  test('stop() (already stopped)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    await storage.stop();

    // Test --------------------------------------------------------------------

    // Assert that `storage.stop()` resolves.
    expect(storage.stop()).resolves.toBe(storage);
  });
});
