import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import {
  InvalidCredentialsError,
  MissingCredentialsError,
  ResourceNotFoundError,
  Selector,
} from '@hive/sdk';
import { Server } from '@hive/server';
import { StaticAuth } from '@hive/static-auth';
import getPort from 'get-port';
import { Hive } from 'hive';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('list({ parent: null })', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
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

  test('list({ parent: null }) (invalid credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      auth: new StaticAuth(['super-secret']),
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: 'invalid',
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

      // Assert that `list` rejects with an `InvalidCredentialsError`.
      expect(local.storage.list()).rejects.toThrow(InvalidCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: null }) (missing credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      auth: new StaticAuth(['super-secret']),
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: null,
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

      // Assert that `list` rejects with a `MissingCredentialsError`.
      expect(local.storage.list()).rejects.toThrow(MissingCredentialsError);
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

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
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

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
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

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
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

  test('list({ parent: Database }) (invalid credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      auth: new StaticAuth(['super-secret']),
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: 'invalid',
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

      // Assert that `list` rejects with an `InvalidCredentialsError`.
      expect(local.storage.list({ parent: database })).rejects.toThrow(
        InvalidCredentialsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database }) (missing credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      auth: new StaticAuth(['super-secret']),
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: null,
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

      // Assert that `list` rejects with a `MissingCredentialsError`.
      expect(local.storage.list({ parent: database })).rejects.toThrow(
        MissingCredentialsError,
      );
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

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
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

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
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

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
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

  test('list({ parent: Namespace }) (invalid credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      auth: new StaticAuth(['super-secret']),
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: 'invalid',
          },
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const namespace = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(namespace);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `list` rejects with an `InvalidCredentialsError`.
      expect(local.storage.list({ parent: namespace })).rejects.toThrow(
        InvalidCredentialsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Namespace }) (missing credentials)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Hive({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      auth: new StaticAuth(['super-secret']),
      extend: (router) => router.route('/api', api),
    }).start();

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            token: null,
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

      // Assert that `list` rejects with a `MissingCredentialsError`.
      expect(local.storage.list({ parent })).rejects.toThrow(MissingCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
