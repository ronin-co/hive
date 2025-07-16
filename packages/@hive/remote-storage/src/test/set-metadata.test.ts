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
  test('setMetadata(Database)', async () => {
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

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Database (cached))', async () => {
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

    await local.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that `getMetadata` resolves the expected metadata.
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Database (non-existent))', async () => {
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

      // Assert that `setMetadata` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Database) (invalid credentials)', async () => {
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

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with an `InvalidCredentialsError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(InvalidCredentialsError);

      // Assert that the metadata of the Resource were not updated on the
      // remote instance.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });

      // Assert that the metadata of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Database) (missing credentials)', async () => {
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

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with a `MissingCredentialsError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(MissingCredentialsError);

      // Assert that the metadata of the Resource were not updated on the
      // remote instance.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });

      // Assert that the metadata of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace)', async () => {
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

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace (cached))', async () => {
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

    await local.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` resolves the updated metadata.
      expect(
        await local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).toEqual({
        createdAt: expect.any(String),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace (non-existent))', async () => {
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

      // Assert that `setMetadata` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace) (invalid credentials)', async () => {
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

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with an `InvalidCredentialsError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(InvalidCredentialsError);

      // Assert that the metadata of the Resource were not updated on the
      // remote instance.
      expect(await remote.storage.getMetadata(selector)).toEqual({});

      // Assert that the metadata of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setMetadata(Namespace) (missing credentials)', async () => {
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

    await remote.storage.create(selector, {
      metadata: null,
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setMetadata` rejects with a `MissingCredentialsError`.
      expect(
        local.storage.setMetadata(selector, {
          createdAt: new Date().toISOString(),
        }),
      ).rejects.toThrow(MissingCredentialsError);

      // Assert that the metadata of the Resource were not updated on the
      // remote instance.
      expect(await remote.storage.getMetadata(selector)).toEqual({});

      // Assert that the metadata of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
