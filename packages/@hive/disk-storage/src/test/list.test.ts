import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('list({ parent: null })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await storage.list({ parent: null })).toEqual([]);

      // Create a new Database.
      await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      );

      // Create a new Namespace.
      await storage.create(
        new Selector({
          type: 'namespace',
          id: crypto.randomUUID(),
        }),
      );

      // Assert that `list` resolves with the expected Selectors.
      expect(await storage.list({ parent: null })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);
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

      // Create a new Database.
      const parent = await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      );

      // Test --------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Snapshot.
      await storage.create(
        new Selector({
          type: 'snapshot',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Create a new Branch.
      await storage.create(
        new Selector({
          type: 'branch',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Assert that `list` resolves with the expected Selectors.
      expect(await storage.list({ parent })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);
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

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(
        storage.list({
          parent,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await rm(storage.dir, { recursive: true });
    }
  });

  test('list({ parent: Namespace })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Create a new Database.
      const parent = await storage.create(
        new Selector({
          type: 'namespace',
          id: crypto.randomUUID(),
        }),
      );

      // Test --------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      await storage.create(
        new Selector({
          type: 'namespace',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Create a new Database.
      await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Assert that `list` resolves with the expected Selectors.
      expect(await storage.list({ parent })).toEqual([
        expect.any(Selector),
        expect.any(Selector),
      ]);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('list({ parent: Namespace (non-existing) })', async () => {
    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: resolve('.test', crypto.randomUUID()),
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `list` rejects with a `ResourceNotFoundError`.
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
