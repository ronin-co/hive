import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('stop()', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `storage.stop()` resolves.
      expect(storage.stop()).resolves.toBe(storage);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('stop() (already stopped)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      await rm(tmpDir, { recursive: true });
    }
  });
});
