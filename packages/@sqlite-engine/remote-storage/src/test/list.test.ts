import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { ResourceNotFoundError } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('list({ parent: null })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      // Assert that `.list()` resolves no Resources.
      expect(await local.storage.list()).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(database);

      // Assert that `list` resolves the expected Resources.
      expect(
        await local.storage.list().then((res) => res.map((selector) => selector.key)),
      ).toEqual([namespace.key, database.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const database = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(database);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves no Resources.
      expect(await local.storage.list({ parent: database })).toEqual([]);

      // Create a new Snapshot.
      const snapshot = new Selector({
        type: 'snapshot',
        id: crypto.randomUUID(),
        parent: database,
      });

      await remote.storage.create(snapshot);

      // Create a new Branch.
      const branch = new Selector({
        type: 'branch',
        id: crypto.randomUUID(),
        parent: database,
      });

      await remote.storage.create(branch);

      // Assert that `list` resolves the expected Resources.
      expect(
        await local.storage
          .list({ parent: database })
          .then((res) => res.map((selector) => selector.key)),
      ).toEqual([snapshot.key, branch.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database (cached) })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const database = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(database);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves no Resources.
      expect(await local.storage.list({ parent: database })).toEqual([]);

      // Create a new Snapshot.
      const snapshot = new Selector({
        type: 'snapshot',
        id: crypto.randomUUID(),
        parent: database,
      });

      await remote.storage.create(snapshot);

      // Create a new Branch.
      const branch = new Selector({
        type: 'branch',
        id: crypto.randomUUID(),
        parent: database,
      });

      await remote.storage.create(branch);

      // Assert that `list` resolves the expected Resources.
      expect(
        await local.storage
          .list({ parent: database })
          .then((res) => res.map((selector) => selector.key)),
      ).toEqual([snapshot.key, branch.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database (non-existing) })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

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

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(parent);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      await remote.storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      await remote.storage.create(database);

      // Assert that `list` resolves the expected Resources.
      expect(
        await local.storage
          .list({ parent })
          .then((res) => res.map((selector) => selector.key)),
      ).toEqual([namespace.key, database.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Namespace (cached) })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const parent = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await local.storage.create(parent);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` resolves no Resources.
      expect(await local.storage.list({ parent })).toEqual([]);

      // Create a new Namespace.
      const namespace = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      await remote.storage.create(namespace);

      // Create a new Database.
      const database = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      await remote.storage.create(database);

      // Assert that `list` resolves the expected Resources.
      expect(
        await local.storage
          .list({ parent })
          .then((res) => res.map((selector) => selector.key)),
      ).toEqual([namespace.key, database.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Namespace (non-existing) })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(local.storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
