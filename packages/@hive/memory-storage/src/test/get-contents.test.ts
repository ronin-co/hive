import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { EventEmitter, type EventMap } from '@hive/sdk/events';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { ByteStream, byteStreamToBinary } from '@hive/streams';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('getContents(Database)', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    await storage.query(selector, {
      statements: [
        { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
      ],
      mode: 'DEFERRED',
    });

    // Test --------------------------------------------------------------------

    // Assert that `getContents` resolves.
    const { contents, metadata } = await storage.getContents(selector);

    // Assert that `contents` is a `ByteStream`.
    expect(contents).toBeInstanceOf(ByteStream);

    // Assert that `contents` returned the expected contents.
    expect(await byteStreamToBinary(contents)).not.toEqual(SQLITE_FIXTURE);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      key: selector.key,
      type: 'database',
      parent: null,
      size: expect.any(Number),
      indexedAt: expect.any(Date),
      createdAt: expect.any(Date),
      modifiedAt: expect.any(Date),
    });
  });

  test('getContents(Database (missing))', async () => {
    // Setup -------------------------------------------------------------------

    const driver = new BunDriver();
    const events = new EventEmitter<EventMap>();

    const storage = new MemoryStorage();

    await storage.start({ driver, events });

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `getContents` rejects with a `ResourceNotFoundError`.
    expect(storage.getContents(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
