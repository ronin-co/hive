import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';

describe('DiskStorage', () => {
  test('stop()', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `storage.stop()` resolves.
      expect(storage.stop()).resolves.toBe(storage);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('stop() (already stopped)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Stop the Storage.
      await storage.stop();

      // Test --------------------------------------------------------------------

      // Assert that `storage.stop()` resolves.
      expect(storage.stop()).resolves.toBe(storage);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
