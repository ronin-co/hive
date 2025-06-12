import { describe, expect, test } from 'bun:test';
import { MemoryStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import {
  Resource,
  ResourceNotFoundError,
  SQLITE_FIXTURE,
  Selector,
} from '@sqlite-engine/sdk';

describe('MemoryStorage', () => {
  test('list()', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    // Assert that `storage.list()` resolves.
    expect(storage.list()).resolves.toEqual([]);

    // Create a new Resource.
    const parent = await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
      SQLITE_FIXTURE,
    );

    // Create a new Subresource.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      }),
      SQLITE_FIXTURE,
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

    // Assert that `storage.list()` resolves.
    expect(storage.list({ parent: null })).resolves.toEqual([]);

    // Create a new Resource.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.list()` resolves with the expected Selector.
    expect(storage.list({ parent: null })).resolves.toEqual([expect.any(Selector)]);
  });

  test('list({ parent: Selector })', async () => {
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
      SQLITE_FIXTURE,
    );

    // Test --------------------------------------------------------------------

    // Assert that `storage.list()` resolves.
    expect(storage.list({ parent: parent.selector })).resolves.toEqual([]);

    // Create a new Subresource.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.list()` resolves with the expected Selector.
    expect(storage.list({ parent: parent.selector })).resolves.toEqual([
      expect.any(Selector),
    ]);
  });

  test('list({ parent: Selector (non-existing) })', async () => {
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

    // Assert that `storage.list()` rejects with a `ResourceNotFoundError`.
    expect(
      storage.list({
        parent,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('list({ parent: Resource })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const parent = await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
      SQLITE_FIXTURE,
    );

    // Test --------------------------------------------------------------------

    // Assert that `storage.list()` resolves with the expected Selector.
    expect(storage.list({ parent })).resolves.toEqual([]);

    // Create a new Subresource.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      }),
      SQLITE_FIXTURE,
    );

    // Assert that `storage.list()` resolves with the expected Selector.
    expect(storage.list({ parent })).resolves.toEqual([expect.any(Selector)]);
  });

  test('list({ parent: Resource (non-existing) })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const parent = new Resource({
      selector: new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
      storage,
    });

    // Test --------------------------------------------------------------------

    // Assert that `storage.list()` rejects with a `ResourceNotFoundError`.
    expect(storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);
  });
});
