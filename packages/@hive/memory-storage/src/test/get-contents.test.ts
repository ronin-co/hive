import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { ByteStream, byteStreamToBinary } from '@hive/streams';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('getContents(Database)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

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
    const contents = await storage.getContents(selector);

    // Assert that `storage.getContents(selector)` resolves a `ByteStream`.
    expect(contents).toBeInstanceOf(ByteStream);

    // Assert that the current contents of the Database are returned.
    expect(await byteStreamToBinary(contents)).not.toEqual(SQLITE_FIXTURE);
  });

  test('getContents(Database (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `getContents` rejects with a `ResourceNotFoundError`.
    expect(storage.getContents(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
