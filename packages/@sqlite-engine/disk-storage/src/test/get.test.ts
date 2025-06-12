import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Database, ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { SQLITE_FIXTURE } from '@sqlite-engine/sdk';

describe('DiskStorage', () => {
  test('get(Selector)', async () => {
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

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Assert that `storage.get(selector)` resolves.
      const resource = await storage.get(selector);

      // Assert that `storage.get(selector)` resolves a `Database`.
      expect(resource).toBeInstanceOf(Database);

      // Assert that the key of the Database matches the key of the Selector.
      expect(resource.key).toEqual(selector.key);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('get(Selector (non-existing))', async () => {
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

      // Assert that `storage.get(selector)` throws a `ResourceNotFoundError`.
      expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
