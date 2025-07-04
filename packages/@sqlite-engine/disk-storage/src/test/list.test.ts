import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('list()', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `storage.list()` resolves.
      expect(storage.list()).resolves.toEqual([]);

      // Create a new Resource.
      const parent = await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        {
          contents: SQLITE_FIXTURE,
          metadata: null,
        },
      );

      // Create a new Subresource.
      await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
        {
          contents: SQLITE_FIXTURE,
          metadata: null,
        },
      );

      // Assert that `storage.list()` resolves only the root Resource.
      expect(storage.list()).resolves.toEqual([expect.any(Selector)]);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('list({ parent: null })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `storage.list()` resolves.
      expect(storage.list({ parent: null })).resolves.toEqual([]);

      // Create a new Resource.
      await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        {
          contents: SQLITE_FIXTURE,
          metadata: null,
        },
      );

      // Assert that `storage.list()` resolves with the expected Selector.
      expect(storage.list({ parent: null })).resolves.toEqual([expect.any(Selector)]);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('list({ parent: Database })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Create a new Resource.
      const parent = await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        {
          contents: SQLITE_FIXTURE,
          metadata: null,
        },
      );

      // Test --------------------------------------------------------------------

      // Assert that `storage.list()` resolves.
      expect(storage.list({ parent })).resolves.toEqual([]);

      // Create a new Subresource.
      await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
        {
          contents: SQLITE_FIXTURE,
          metadata: null,
        },
      );

      // Assert that `storage.list()` resolves with the expected Selector.
      expect(storage.list({ parent })).resolves.toEqual([expect.any(Selector)]);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('list({ parent: Database (non-existing) })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `storage.list()` rejects with a `ResourceNotFoundError`.
      expect(
        storage.list({
          parent,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await rm(storage.dir, { recursive: true });
    }
  });
});
