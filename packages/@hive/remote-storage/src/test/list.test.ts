import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { Server } from '@hive/server';
import getPort from 'get-port';
import { RemoteStorage } from '@/index';

describe('RemoteStorage()', () => {
  test('list({ parent: null})', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
        }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent: null })).toEqual([]);

      // Create a new Namespace.
      const { resource: namespace } = await remote.storage.create(
        new Selector({
          type: 'namespace',
          id: crypto.randomUUID(),
        }),
      );

      // Create a new Database.
      const { resource: database } = await remote.storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      );

      // Assert that `list` resolves with the expected Resources.
      expect(await local.storage.list({ parent: null })).toEqual([
        {
          key: expect.any(String),
          type: 'namespace',
          parent: null,
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
        },
        {
          key: expect.any(String),
          type: 'database',
          parent: null,
          size: expect.any(Number),
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
        },
      ]);

      // Delete the Resources.
      await remote.storage.delete(namespace);
      await remote.storage.delete(database);

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent: null })).toEqual([]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
        }),
    }).start();

    const parent = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(parent);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);

      // Create a new Snapshot.
      const { resource: snapshot } = await remote.storage.create(
        new Selector({
          type: 'snapshot',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Create a new Branch.
      const { resource: branch } = await remote.storage.create(
        new Selector({
          type: 'branch',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Assert that `list` resolves with the expected Resources.
      expect(await local.storage.list({ parent })).toEqual([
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

      // Delete the Resources.
      await remote.storage.delete(snapshot);
      await remote.storage.delete(branch);

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database (missing) })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
        }),
    }).start();

    const parent = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(local.storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Namespace })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
        }),
    }).start();

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(parent);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      const { resource: namespace } = await remote.storage.create(
        new Selector({
          type: 'namespace',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Create a new Database.
      const { resource: database } = await remote.storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Assert that `list` resolves with the expected Resources.
      expect(await local.storage.list({ parent })).toEqual([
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

      // Delete the Resources.
      await remote.storage.delete(namespace);
      await remote.storage.delete(database);

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database (missing) })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
        }),
    }).start();

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(local.storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});

describe('RemoteStorage({ replication: { ... } })', () => {
  test('list({ parent: null})', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          replication: {
            storage: new MemoryStorage({
              driver: new BunDriver(),
            }),
          },
        }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent: null })).toEqual([]);

      // Create a new Namespace.
      const { resource: namespace } = await remote.storage.create(
        new Selector({
          type: 'namespace',
          id: crypto.randomUUID(),
        }),
      );

      // Create a new Database.
      const { resource: database } = await remote.storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      );

      // Assert that `list` resolves with the expected Resources.
      expect(await local.storage.list({ parent: null })).toEqual([
        {
          key: expect.any(String),
          type: 'namespace',
          parent: null,
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
        },
        {
          key: expect.any(String),
          type: 'database',
          parent: null,
          size: expect.any(Number),
          indexedAt: expect.any(Date),
          createdAt: expect.any(Date),
          modifiedAt: null,
        },
      ]);

      // Delete the Resources.
      await remote.storage.delete(namespace);
      await remote.storage.delete(database);

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent: null })).toEqual([]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          replication: {
            storage: new MemoryStorage({
              driver: new BunDriver(),
            }),
          },
        }),
    }).start();

    const parent = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(parent);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);

      // Create a new Snapshot.
      const { resource: snapshot } = await remote.storage.create(
        new Selector({
          type: 'snapshot',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Create a new Branch.
      const { resource: branch } = await remote.storage.create(
        new Selector({
          type: 'branch',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Assert that `list` resolves with the expected Resources.
      expect(await local.storage.list({ parent })).toEqual([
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

      // Delete the Resources.
      await remote.storage.delete(snapshot);
      await remote.storage.delete(branch);

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database (missing) })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          replication: {
            storage: new MemoryStorage({
              driver: new BunDriver(),
            }),
          },
        }),
    }).start();

    const parent = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(local.storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Namespace })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          replication: {
            storage: new MemoryStorage({
              driver: new BunDriver(),
            }),
          },
        }),
    }).start();

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(parent);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      const { resource: namespace } = await remote.storage.create(
        new Selector({
          type: 'namespace',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Create a new Database.
      const { resource: database } = await remote.storage.create(
        new Selector({
          type: 'database',
          id: crypto.randomUUID(),
          parent,
        }),
      );

      // Assert that `list` resolves with the expected Resources.
      expect(await local.storage.list({ parent })).toEqual([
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

      // Delete the Resources.
      await remote.storage.delete(namespace);
      await remote.storage.delete(database);

      // Assert that `list` resolves with no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database (missing) })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          replication: {
            storage: new MemoryStorage({
              driver: new BunDriver(),
            }),
          },
        }),
    }).start();

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(local.storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
