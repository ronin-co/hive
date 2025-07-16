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
  test('delete(Database)', async () => {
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

      // Assert that `delete` resolves.
      await local.storage.delete(selector);

      // Assert that the Database was deleted on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Database is deleted locally.
      expect(await local.storage.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Database (cached))', async () => {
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

      // Assert that `delete` resolves.
      await local.storage.delete(selector);

      // Assert that the Database was deleted on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Database is deleted locally.
      expect(await local.storage.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Database (non-existent))', async () => {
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

      // Assert that `delete` rejects with a `ResourceNotFoundError`.
      expect(local.storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Database) (invalid credentials)', async () => {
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
      auth: new StaticAuth(['super-secret']),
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

      // Assert that `delete` rejects with an `InvalidCredentialsError`.
      expect(local.storage.delete(selector)).rejects.toThrow(InvalidCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Database) (missing credentials)', async () => {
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
      auth: new StaticAuth(['super-secret']),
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

      // Assert that `delete` rejects with a `MissingCredentialsError`.
      expect(local.storage.delete(selector)).rejects.toThrow(MissingCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Namespace)', async () => {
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

      // Assert that `delete` resolves.
      await local.storage.delete(selector);

      // Assert that the Namespace was deleted on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Namespace is deleted locally.
      expect(await local.storage.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Namespace (cached))', async () => {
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

      // Assert that `delete` resolves.
      await local.storage.delete(selector);

      // Assert that the Namespace was deleted on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Namespace is deleted locally.
      expect(await local.storage.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Namespace (non-existent))', async () => {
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

      // Assert that `delete` rejects with a `ResourceNotFoundError`.
      expect(local.storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Namespace) (invalid credentials)', async () => {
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
      auth: new StaticAuth(['super-secret']),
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

      // Assert that `delete` rejects with an `InvalidCredentialsError`.
      expect(local.storage.delete(selector)).rejects.toThrow(InvalidCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('delete(Namespace) (missing credentials)', async () => {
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
      auth: new StaticAuth(['super-secret']),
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

      // Assert that `delete` rejects with a `MissingCredentialsError`.
      expect(local.storage.delete(selector)).rejects.toThrow(MissingCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
