import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Resource,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('list()', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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
        SQLITE_FIXTURE,
      );

      // Create a new Subresource.
      await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
        SQLITE_FIXTURE,
      );

      // Assert that `storage.list()` resolves only the root Resource.
      expect(storage.list()).resolves.toEqual([expect.any(Selector)]);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('list({ parent: null })', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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
        SQLITE_FIXTURE,
      );

      // Assert that `storage.list()` resolves with the expected Selector.
      expect(storage.list({ parent: null })).resolves.toEqual([expect.any(Selector)]);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('list({ parent: Selector })', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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
        SQLITE_FIXTURE,
      );

      // Test --------------------------------------------------------------------

      // Assert that `storage.list()` resolves.
      expect(storage.list({ parent: parent.selector })).resolves.toEqual([]);

      // Create a new Subresource.
      await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
        SQLITE_FIXTURE,
      );

      // Assert that `storage.list()` resolves with the expected Selector.
      expect(storage.list({ parent: parent.selector })).resolves.toEqual([
        expect.any(Selector),
      ]);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('list({ parent: Selector (non-existing) })', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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
      await rm(tmpDir, { recursive: true });
    }
  });

  test('list({ parent: Resource })', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const parent = await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        SQLITE_FIXTURE,
      );

      // Test --------------------------------------------------------------------

      // Assert that `storage.list()` resolves with the expected Selector.
      expect(storage.list({ parent })).resolves.toEqual([]);

      // Create a new Subresource.
      await storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
        SQLITE_FIXTURE,
      );

      // Assert that `storage.list()` resolves with the expected Selector.
      expect(storage.list({ parent })).resolves.toEqual([expect.any(Selector)]);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('list({ parent: Resource (non-existing) })', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const parent = new Resource({
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
        storage,
      });

      // Test --------------------------------------------------------------------

      // Assert that `storage.list()` rejects with a `ResourceNotFoundError`.
      expect(storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });
});
