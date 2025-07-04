import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { ResourceNotFoundError, Selector } from '@sqlite-engine/sdk';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('list()', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    // Assert that `.list()` resolves.
    expect(storage.list()).resolves.toEqual([]);

    // Create a new Resource.
    const parent = await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
    );

    // Create a new Subresource.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      }),
    );

    // Assert that `storage.list()` resolves only the root Resource.
    expect(storage.list()).resolves.toEqual([expect.any(Selector)]);
  });

  test('list({ parent: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    // Assert that `.list()` resolves.
    expect(storage.list({ parent: null })).resolves.toEqual([]);

    // Create a new Resource.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
    );

    // Assert that `storage.list()` resolves with the expected Selector.
    expect(storage.list({ parent: null })).resolves.toEqual([expect.any(Selector)]);
  });

  test('list({ parent: Database })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Create a new Resource.
    const parent = await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
    );

    // Test --------------------------------------------------------------------

    // Assert that `.list()` resolves.
    expect(storage.list({ parent })).resolves.toEqual([]);

    // Create a new Subresource.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      }),
    );

    // Assert that `storage.list()` resolves with the expected Selector.
    expect(storage.list({ parent })).resolves.toEqual([expect.any(Selector)]);
  });

  test('list({ parent: Database (non-existing) })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const parent = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `.list({ parent: Selector (non-existing) })` rejects with a
    // `ResourceNotFoundError`.
    expect(
      storage.list({
        parent,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });
});
