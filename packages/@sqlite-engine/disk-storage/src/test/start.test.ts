import { describe, expect, test } from 'bun:test';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('start()', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      // Test --------------------------------------------------------------------

      // Assert that `storage.start()` resolves.
      expect(storage.start()).resolves.toBe(storage);
    } finally {
      await rm(storage.dir, { recursive: true });
    }
  });

  test('start() (already started)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `storage.start()` resolves.
      expect(storage.start()).resolves.toBe(storage);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('start() (existing directory)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    await mkdir(storage.dir, { recursive: true });

    try {
      // Test --------------------------------------------------------------------

      // Assert that `storage.start()` resolves.
      expect(storage.start()).resolves.toBe(storage);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
