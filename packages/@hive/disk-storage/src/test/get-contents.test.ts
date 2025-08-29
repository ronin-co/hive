import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { ByteStream, byteStreamToBinary } from '@hive/streams';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('getContents(Database)', async () => {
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
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      // Test --------------------------------------------------------------------

      // Assert that `getContents` resolves.
      const contents = await storage.getContents(selector);

      // Assert that `getContents` resolves a `ByteStream`.
      expect(contents).toBeInstanceOf(ByteStream);

      // Assert that the current contents of the Database are returned.
      expect(await byteStreamToBinary(contents)).not.toEqual(SQLITE_FIXTURE);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });

  test('getContents(Database (non-existing))', async () => {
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

      // Assert that `getContents` throws a `ResourceNotFoundError`.
      expect(storage.getContents(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(storage.dir, { recursive: true });
    }
  });
});
