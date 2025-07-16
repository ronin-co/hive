import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import {
  Database,
  InvalidCredentialsError,
  MissingCredentialsError,
  Namespace,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@hive/sdk';
import { Server } from '@hive/server';
import { StaticAuth } from '@hive/static-auth';
import { byteStreamToBinary } from '@hive/streams';
import getPort from 'get-port';
import { Hive } from 'hive';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` resolves the expected Database.
      expect(await local.storage.get(selector)).toBeInstanceOf(Database);

      // Assert that the Database is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Database (cached))', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` resolves the expected Database.
      expect(await local.storage.get(selector)).toBeInstanceOf(Database);

      // Assert that the Database is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Database (cached but stale))', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Modify the Resource in the cache so that its contents differ.
      await (local.storage as RemoteStorage).cache!.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `get` resolves the expected Resource.
      expect(await local.storage.get(selector)).toBeInstanceOf(Database);

      // Assert that the Database is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);

      // Assert that the replicated Resource now has the correct state.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(selector)
          .then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Database (non-existent))', async () => {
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

  test('get(Database) (invalid credentials)', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` rejects with an `InvalidCredentialsError`.
      expect(local.storage.get(selector)).rejects.toThrow(InvalidCredentialsError);

      // Assert that the Resource was not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Database) (missing credentials)', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` rejects with a `MissingCredentialsError`.
      expect(local.storage.get(selector)).rejects.toThrow(MissingCredentialsError);

      // Assert that the Resource was not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` resolves the expected Namespace.
      expect(await local.storage.get(selector)).toBeInstanceOf(Namespace);

      // Assert that the Namespace is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Namespace (cached))', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` resolves the expected Namespace.
      expect(await local.storage.get(selector)).toBeInstanceOf(Namespace);

      // Assert that the Namespace is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Namespace (non-existent))', async () => {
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

  test('get(Namespace) (invalid credentials)', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` rejects with an `InvalidCredentialsError`.
      expect(local.storage.get(selector)).rejects.toThrow(InvalidCredentialsError);

      // Assert that the Resource was not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Namespace) (missing credentials)', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `get` rejects with a `MissingCredentialsError`.
      expect(local.storage.get(selector)).rejects.toThrow(MissingCredentialsError);

      // Assert that the Resource was not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
