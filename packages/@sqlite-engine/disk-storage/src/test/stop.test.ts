import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';

describe('DiskStorage', () => {
  test('stop()', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -------------------------------------------------------------------

      const storage = new DiskStorage({
        driver: new BunDriver(),
        dir: tmpDir,
      });

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `storage.stop()` resolves.
      expect(storage.stop()).resolves.toBe(storage);
    } finally {
      await rm(tmpDir, { recursive: true });
    }
  });

  test('stop() (already stopped)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -------------------------------------------------------------------

      const storage = new DiskStorage({
        driver: new BunDriver(),
        dir: tmpDir,
      });

      await storage.start();

      await storage.stop();

      // Test --------------------------------------------------------------------

      // Assert that `storage.stop()` resolves.
      expect(storage.stop()).resolves.toBe(storage);
    } finally {
      await rm(tmpDir, { recursive: true });
    }
  });
});
