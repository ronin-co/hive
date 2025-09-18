import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { COMPCATED_SQLITE_FIXTURE, SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { byteStreamToBinary } from '@hive/streams';
import { DiskStorage } from '@/index';

describe('DiskStorage', () => {
  test('getContents(Database)', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await storage.create(selector);

      // Test --------------------------------------------------------------------

      const { contents, metadata } = await storage.getContents(selector);

      // Assert that the expected contents are returned.
      // Note: getContents() performs vacuum which compacts the database and may
      // modify internal SQLite metadata.
      const result = await byteStreamToBinary(contents);

      // Should be compacted to 4096 bytes.
      expect(result.length).toEqual(4096);

      // SQLite header should match (first 16 bytes contain format info).
      expect(result.slice(0, 16)).toEqual(COMPCATED_SQLITE_FIXTURE.slice(0, 16));

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });

      // Modify the contents of the Database.
      await storage.query(selector, {
        statements: [
          { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
        ],
        mode: 'DEFERRED',
      });

      const { contents: newContents, metadata: newMetadata } =
        await storage.getContents(selector);

      // Assert that the expected contents are returned.
      expect(await byteStreamToBinary(newContents)).not.toEqual(SQLITE_FIXTURE);

      // Assert that the expected metadata is returned.
      expect(newMetadata).toEqual({
        key: selector.key,
        type: selector.type,
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: expect.any(Date),
      });
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });

  test('getContents(Database (missing))', async () => {
    const dir = resolve('.test', crypto.randomUUID());

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new DiskStorage({
      dir,
    });

    try {
      // Setup -------------------------------------------------------------------

      await storage.start({ driver, events });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Test --------------------------------------------------------------------

      // Assert that `getContents` rejects with a `ResourceNotFoundError`.
      expect(storage.getContents(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await storage.stop();

      await rm(dir, { recursive: true });
    }
  });
});
