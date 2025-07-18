import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { Database } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('get(Database)', async () => {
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

      // Assert that `get` resolves.
      const resource = await storage.get(selector);

      // Assert that `get` resolves a `Database`.
      expect(resource).toBeInstanceOf(Database);

      // Assert that the key of the Database matches the key of the Selector.
      expect(resource.key).toEqual(selector.key);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('get(Database (non-existing))', async () => {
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

      // Assert that `get` throws a `ResourceNotFoundError`.
      expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('get(Namespace)', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await storage.create(selector, {
        metadata: null,
      });

      // Test --------------------------------------------------------------------

      // Assert that `get` resolves.
      const resource = await storage.get(selector);

      // Assert that `get` resolves a `Namespace`.
      expect(resource).toBeInstanceOf(Namespace);

      // Assert that the key of the Namespace matches the key of the Selector.
      expect(resource.key).toEqual(selector.key);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('get(Namespace (non-existing))', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `get` throws a `ResourceNotFoundError`.
      expect(storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
