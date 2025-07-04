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

    // Test --------------------------------------------------------------------

    // Assert that `setMetadata` resolves the updated metadata.

    expect(
      storage.setMetadata(selector, {
        createdAt: new Date().toISOString(),
      }),
    ).resolves.toEqual({
      size: expect.any(Number),
      createdAt: expect.any(String),
    });

    // Assert that the expected metadata is returned.
    expect(storage.getMetadata(selector)).resolves.toEqual({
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
      storage.setMetadata(selector, {
        createdAt: new Date().toISOString(),
      }),
    ).resolves.toEqual({
      createdAt: expect.any(String),
    });

    // Assert that the expected metadata is returned.
    expect(storage.getMetadata(selector)).resolves.toEqual({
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
