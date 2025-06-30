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
  test('delete(Selector)', async () => {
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

      // Ensure that `storage.delete(selector)` resolves.
      await storage.delete(selector);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('delete(Selector (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `storage.delete(selector)` throws a `ResourceNotFoundError`.
      expect(storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('delete(Resource)', async () => {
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

      const resource = await storage.create(selector, SQLITE_FIXTURE);

      // Test --------------------------------------------------------------------

      // Ensure that `storage.delete(resource)` resolves.
      await storage.delete(resource);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('delete(Resource (non-existing))', async () => {
    const tmpDir = resolve('.test', crypto.randomUUID());

    const storage = new DiskStorage({
      driver: new BunDriver(),
      dir: tmpDir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start();

      // Test --------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Resource({
        selector,
        storage,
      });

      // Assert that `storage.delete(resource)` throws a `ResourceNotFoundError`.
      expect(storage.delete(resource)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await rm(tmpDir, { recursive: true });
    }
  });
});
