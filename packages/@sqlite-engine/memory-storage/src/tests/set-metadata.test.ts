import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('setMetadata(Database, DatabaseMetadata)', async () => {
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
      statements: ['CREATE TABLE samples (sample TEXT);'],
      transaction: 'DEFERRED',
      raw: false,
    });

    // Test --------------------------------------------------------------------

    // Assert that `.setMetadata(Selector, DatabaseMetadata)` resolves.
    const metadata = await storage.setMetadata(selector, {
      createdAt: new Date().toISOString(),
    });

    // Assert that the updated metadata is returned.
    expect(metadata).toEqual({
      size: expect.any(Number),
      createdAt: expect.any(String),
    });

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      size: expect.any(Number),
      createdAt: expect.any(String),
    });
  });

  test('setMetadata(Database (non-existing), DatabaseMetadata)', async () => {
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

    // Assert that `.setMetadata(Selector (non-existing), DatabaseMetadata)`
    // rejects with a `ResourceNotFoundError`.
    expect(
      storage.setMetadata(selector, {
        createdAt: new Date().toISOString(),
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });
});
