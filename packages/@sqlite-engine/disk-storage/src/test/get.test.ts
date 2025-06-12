import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Resource, ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { SQLITE_FIXTURE } from '@sqlite-engine/sdk';

describe('DiskStorage', () => {
  test('get(Selector)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      // Assert that the expected Resource is returned.
      expect(resource).toBeInstanceOf(Resource);

      // Assert that the Resource matches the expected Selector.
      expect(resource.selector.key).toEqual(selector.key);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('get(Selector (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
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

      await rm(tmpDir, { recursive: true });
    }
  });

  test('get(Resource)', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Assert that `storage.get(resource)` resolves.
      const retrieved = await storage.get(resource);

      // Assert that the expected Resource is returned.
      expect(retrieved).toBeInstanceOf(Resource);

      // Assert that the Resource matches the expected Selector.
      expect(retrieved.selector.key).toEqual(selector.key);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('get(Resource (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      // Test --------------------------------------------------------------------

      // Assert that `storage.get(resource)` throws a `ResourceNotFoundError`.
      expect(storage.get(resource)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });
});
