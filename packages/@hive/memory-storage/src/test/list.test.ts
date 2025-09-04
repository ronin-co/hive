import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@hive/bun-driver';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { MemoryStorage } from '@/index';

describe('MemoryStorage', () => {
  test('list({ parent: null })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    // Test --------------------------------------------------------------------

    // Assert that `list` resolves with no Resources.
    expect(await storage.list({ parent: null })).toEqual([]);

    // Create a new Database.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      }),
    );

    // Create a new Namespace.
    await storage.create(
      new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      }),
    );

    // Assert that `list` resolves with the expected Resources.
    expect(await storage.list({ parent: null })).toEqual([
      {
        key: expect.any(String),
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      },
      {
        key: expect.any(String),
        type: 'namespace',
        parent: null,
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      },
    ]);
  });

  test('list({ parent: Database })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const parent = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await storage.create(parent);

    // Test --------------------------------------------------------------------

    // Assert that `list` resolves with no Resources.
    expect(await storage.list({ parent })).toEqual([]);

    // Create a new Snapshot.
    await storage.create(
      new Selector({
        type: 'snapshot',
        id: crypto.randomUUID(),
        parent,
      }),
    );

    // Create a new Branch.
    await storage.create(
      new Selector({
        type: 'branch',
        id: crypto.randomUUID(),
        parent,
      }),
    );

    // Assert that `list` resolves with the expected Resources.
    expect(await storage.list({ parent })).toEqual([
      {
        key: expect.any(String),
        type: 'snapshot',
        parent: parent.key,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      },
      {
        key: expect.any(String),
        type: 'branch',
        parent: parent.key,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      },
    ]);
  });

  test('list({ parent: Database (missing) })', async () => {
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

    // Assert that `list` rejects with a `ResourceNotFoundError`.
    expect(
      storage.list({
        parent,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });

  test('list({ parent: Namespace })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await storage.create(parent);

    // Test --------------------------------------------------------------------

    // Assert that `list` resolves with no Resources.
    expect(await storage.list({ parent })).toEqual([]);

    // Create a new Namespace.
    await storage.create(
      new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      }),
    );

    // Create a new Database.
    await storage.create(
      new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      }),
    );

    // Assert that `list` resolves with the expected Resources.
    expect(await storage.list({ parent })).toEqual([
      {
        key: expect.any(String),
        type: 'namespace',
        parent: parent.key,
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      },
      {
        key: expect.any(String),
        type: 'database',
        parent: parent.key,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      },
    ]);
  });

  test('list({ parent: Namespace (missing) })', async () => {
    // Setup -------------------------------------------------------------------

    const storage = new MemoryStorage({
      driver: new BunDriver(),
    });

    await storage.start();

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    // Test --------------------------------------------------------------------

    // Assert that `list` rejects with a `ResourceNotFoundError`.
    expect(
      storage.list({
        parent,
      }),
    ).rejects.toThrow(ResourceNotFoundError);
  });
});
