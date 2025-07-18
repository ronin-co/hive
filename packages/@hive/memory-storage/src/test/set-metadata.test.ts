import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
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

    // Test --------------------------------------------------------------------

    // Assert that `setMetadata` resolves the updated metadata.

    expect(
      await storage.setMetadata(selector, {
        createdAt: new Date().toISOString(),
      }),
    ).toEqual({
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

    // Assert that `setMetadata` rejects with a `ResourceNotFoundError`.
    expect(
      storage.setMetadata(selector, {
        createdAt: new Date().toISOString(),
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('setMetadata(Namespace, NamespaceMetadata)', async () => {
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

    // Assert that `setMetadata` resolves the updated metadata.
    expect(
      await storage.setMetadata(selector, {
        createdAt: new Date().toISOString(),
      }),
    ).toEqual({
      createdAt: expect.any(String),
    });

    // Assert that the expected metadata is returned.
    expect(await storage.getMetadata(selector)).toEqual({
      createdAt: expect.any(String),
    });
  });

  test('setMetadata(Namespace (non-existing), NamespaceMetadata)', async () => {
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

    // Assert that `setMetadata` rejects with a `ResourceNotFoundError`.
    expect(
      storage.setMetadata(selector, {
        createdAt: new Date().toISOString(),
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });
});
