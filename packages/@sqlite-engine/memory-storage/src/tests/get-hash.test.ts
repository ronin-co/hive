import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { SQLITE_FIXTURE } from '@sqlite-engine/sdk';

describe('MemoryStorage', () => {
  test('getHash(Selector)', async () => {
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

    // Test --------------------------------------------------------------------

    // Assert that `.getHash(Selector)` resolves.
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
  });

  test('getHash(Selector (non-existing))', async () => {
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

    // Assert that `.getHash(Selector (non-existing))` throws a
    // `ResourceNotFoundError`.
    expect(storage.getHash(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
