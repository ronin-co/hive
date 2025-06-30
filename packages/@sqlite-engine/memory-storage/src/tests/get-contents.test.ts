import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { ByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('getContents(Selector)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, SQLITE_FIXTURE);

    await storage.query(selector, {
      statements: ['CREATE TABLE samples (sample TEXT);'],
      transaction: 'DEFERRED',
      raw: false,
    });

    // Test --------------------------------------------------------------------

    // Assert that `.getContents(Selector)` resolves.
    const contents = await storage.getContents(selector);

    // Assert that `storage.getContents(selector)` resolves a `ByteStream`.
    expect(contents).toBeInstanceOf(ByteStream);

    // Assert that the current contents of the Database are returned.
    expect(await byteStreamToBinary(contents)).not.toEqual(SQLITE_FIXTURE);
  });

  test('getContents(Selector (non-existing))', async () => {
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

    // Assert that `.getContents(Selector (non-existing))` throws a
    // `ResourceNotFoundError`.
    expect(storage.getContents(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
