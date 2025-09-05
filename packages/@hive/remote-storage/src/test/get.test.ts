import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { Database } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { Server } from '@hive/server';
import getPort from 'get-port';
import { RemoteStorage } from '@/index';

describe('RemoteStorage()', () => {
  test('get(Database)', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` resolves.
      const { resource, metadata } = await local.storage.get(selector);

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Database (missing))', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` rejects with a `ResourceNotFoundError`.
      expect(local.storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Namespace)', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` resolves.
      const { resource, metadata } = await local.storage.get(selector);

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Namespace);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: 'namespace',
        parent: null,
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Namespace (missing))', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` rejects with a `ResourceNotFoundError`.
      expect(local.storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});

describe('RemoteStorage({ replication: { ... } })', () => {
  test('get(Database)', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` resolves.
      const { resource, metadata } = await local.storage.get(selector);

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Database);

      // Assert that the expected contents are returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });

      // Assert that a WebSocket connection is open.
      expect(local.storage.ws).toBeDefined();
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the Resource was subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Database (missing))', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` rejects with a `ResourceNotFoundError`.
      expect(local.storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Namespace)', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` resolves.
      const { resource, metadata } = await local.storage.get(selector);

      // Assert that the expected resource is returned.
      expect(resource).toBeInstanceOf(Namespace);

      // Assert that the expected metadata is returned.
      expect(metadata).toEqual({
        key: selector.key,
        type: 'namespace',
        parent: null,
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });

      // Assert that a WebSocket connection is open.
      expect(local.storage.ws).toBeDefined();
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the Resource was subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Namespace (missing))', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` rejects with a `ResourceNotFoundError`.
      expect(local.storage.get(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
