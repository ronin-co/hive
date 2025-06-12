import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DiskStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { SQLITE_FIXTURE } from '@sqlite-engine/sdk';

describe('DiskStorage', () => {
  test('getHash(Selector)', async () => {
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

      // Assert that `storage.getHash(selector)` resolves.
      const hash = await storage.getHash(selector);

      // Assert that the expected hash is returned.
      expect(hash).toBe('md5:1094b9d9d14d2e8d4ce01cfabb82b645');

      // Update the contents of the Database.
      await storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that getting the updated hash resolves.
      const updated = await storage.getHash(selector);

      // Assert that the expected hash is returned.
      expect(updated).not.toBe(hash);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('getHash(Selector (non-existing))', async () => {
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

      // Assert that `storage.getHash(selector)` throws a `ResourceNotFoundError`.
      expect(storage.getHash(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
