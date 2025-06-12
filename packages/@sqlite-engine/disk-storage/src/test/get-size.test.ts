import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { Resource, ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { SQLITE_FIXTURE } from '@sqlite-engine/sdk';

describe('DiskStorage', () => {
  test('getSize(Selector)', async () => {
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

      // Assert that `storage.getSize(selector)` resolves.
      const size = await storage.getSize(selector);

      // Assert that the expected size is returned.
      expect(size).toBe(SQLITE_FIXTURE.length);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('getSize(Selector (non-existing))', async () => {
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

      // Assert that `storage.getSize(selector)` throws a `ResourceNotFoundError`.
      expect(storage.getSize(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('getSize(Resource)', async () => {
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

      // Assert that `storage.getSize(resource)` resolves.
      const size = await storage.getSize(resource);

      // Assert that the expected size is returned.
      expect(size).toBe(SQLITE_FIXTURE.length);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });

  test('getSize(Resource (non-existing))', async () => {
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

      // Assert that `storage.getSize(resource)` throws a `ResourceNotFoundError`.
      expect(storage.getSize(resource)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(tmpDir, { recursive: true });
    }
  });
});
