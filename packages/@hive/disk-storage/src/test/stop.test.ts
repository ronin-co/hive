import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('stop()', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `stop` resolves.
      expect(await storage.stop()).toBe(storage);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('stop() (already stopped)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Stop the Storage.
      await storage.stop();

      // Test --------------------------------------------------------------------

      // Assert that `stop` resolves.
      expect(await storage.stop()).toBe(storage);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
