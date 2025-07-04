import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('setMetadata(Database, DatabaseMetadata)', async () => {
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

      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Test --------------------------------------------------------------------

      // Assert that `setMetadata()` resolves.
      await storage.setMetadata(selector, {
        createdAt: new Date().toISOString(),
      });

      // Assert that the updated metadata is returned.
      expect(await storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('setMetadata(Database (non-existing), DatabaseMetadata)', async () => {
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

      // Assert that `setMetadata()` rejects.
      expect(
        storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
