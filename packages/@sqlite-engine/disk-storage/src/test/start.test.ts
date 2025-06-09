import { describe, expect, test } from 'bun:test';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';

describe('DiskStorage', () => {
  test('start()', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -------------------------------------------------------------------

      const storage = new DiskStorage({
        driver: new BunDriver(),
        dir: tmpDir,
      });

      // Test --------------------------------------------------------------------

      // Assert that `storage.start()` resolves.
      expect(storage.start()).resolves.toBe(storage);
    } finally {
      await rm(tmpDir, { recursive: true });
    }
  });

  test('start() (already started)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    try {
      // Setup -------------------------------------------------------------------

      const storage = new DiskStorage({
        driver: new BunDriver(),
        dir: tmpDir,
      });

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `storage.start()` resolves.
      expect(storage.start()).resolves.toBe(storage);
    } finally {
      await rm(tmpDir, { recursive: true });
    }
  });

  test('start() (existing directory)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());
    await mkdir(tmpDir, { recursive: true });

    try {
      // Setup -------------------------------------------------------------------

      const storage = new DiskStorage({
        driver: new BunDriver(),
        dir: tmpDir,
      });

      // Test --------------------------------------------------------------------

      // Assert that `storage.start()` resolves.
      expect(storage.start()).resolves.toBe(storage);
    } finally {
      await rm(tmpDir, { recursive: true });
    }
  });
});
