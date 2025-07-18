import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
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

    // Test --------------------------------------------------------------------

    // Assert that `getMetadata` resolves the expected metadata.
    expect(await storage.getMetadata(selector)).toEqual({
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

    // Test --------------------------------------------------------------------

    // Assert that `getMetadata` resolves the expected metadata.
    expect(await storage.getMetadata(selector)).toEqual({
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

    // Assert that `getMetadata` rejects with a `ResourceNotFoundError`.
    expect(storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
  });

  test('getMetadata(Namespace)', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(selector, {
      metadata: {
        createdAt: new Date().toISOString(),
      },
    });

    // Test --------------------------------------------------------------------

    // Assert that `getMetadata` resolves the expected metadata.
    expect(await storage.getMetadata(selector)).toEqual({
      createdAt: expect.any(String),
    });
  });

  test('getMetadata(Namespace (no metadata))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(selector);

    // Test --------------------------------------------------------------------

    // Assert that `getMetadata` resolves the expected metadata.
    expect(await storage.getMetadata(selector)).toEqual({});
  });

  test('getMetadata(Namespace (non-existing))', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `getMetadata` rejects with a `ResourceNotFoundError`.
    expect(storage.getMetadata(selector)).rejects.toThrow(ResourceNotFoundError);
  });
});
