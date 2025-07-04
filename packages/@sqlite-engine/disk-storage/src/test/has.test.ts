import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('has(Selector)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, {
        contents: SQLITE_FIXTURE,
        metadata: null,
      });

      // Test --------------------------------------------------------------------

      // Assert that `storage.has(selector)` resolves.
      const has = await storage.has(selector);

      // Assert that the expected result is returned.
      expect(has).toBe(true);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('has(Selector (non-existing))', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `storage.has(selector)` resolves.
      const has = await storage.has(selector);

      // Assert that the expected result is returned.
      expect(has).toBe(false);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
