import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('getMetadata(Database)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, {
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    await storage.query(selector, {
      statements: ['CREATE TABLE samples (sample TEXT);'],
      transaction: 'DEFERRED',
      raw: false,
    });

    // Test --------------------------------------------------------------------

    // Assert that `.getMetadata(Selector)` resolves.
    const metadata = await storage.getMetadata(selector);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      size: expect.any(Number),
      createdAt: expect.any(String),
    });
  });

  test('getMetadata(Database (no metadata))', async () => {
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

    // Assert that `.getMetadata(Selector)` resolves.
    const metadata = await storage.getMetadata(selector);

    // Assert that the expected metadata is returned.
    expect(metadata).toEqual({
      size: expect.any(Number),
    });
  });

  test('getMetadata(Database (non-existing))', async () => {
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
