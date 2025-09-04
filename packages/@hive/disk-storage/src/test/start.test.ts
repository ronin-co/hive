import { describe, expect, test } from 'bun:test';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('start()', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      // Test --------------------------------------------------------------------

      // Assert that `start` resolves.
      expect(await storage.start()).toBe(storage);
    } finally {
      await rm(dir, { recursive: true });
    }
  });

  test('start() (already started)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `start` resolves.
      expect(await storage.start()).toBe(storage);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('start() (existing directory)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir,
    });

    await mkdir(dir, { recursive: true });

    try {
      // Test --------------------------------------------------------------------

      // Assert that `start` resolves.
      expect(await storage.start()).toBe(storage);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
