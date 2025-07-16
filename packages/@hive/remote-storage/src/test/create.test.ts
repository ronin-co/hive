import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { MemoryStorage } from '@hive/memory-storage';
import {
  Database,
  InvalidCredentialsError,
  MissingCredentialsError,
  Namespace,
  ResourceExistsError,
  ResourceNotFoundError,
  Selector,
  SQLITE_FIXTURE,
} from '@hive/sdk';
import { Server } from '@hive/server';
import { StaticAuth } from '@hive/static-auth';
import { binaryToByteStream, byteStreamToBinary } from '@hive/streams';
import getPort from 'get-port';
import { Hive } from 'hive';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('create(Database, { contents: ByteStream, metadata: null })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      expect(
        await local.storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
        }),
      ).toBeInstanceOf(Database);

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });

      // Assert that the Database is replicated locally.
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

  test('create(Database, { contents: ByteStream, metadata: DatabaseMetadata })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      expect(
        await local.storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).toBeInstanceOf(Database);

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that the Database is replicated locally.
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

  test('create(Database, { contents: Uint8Array, metadata: null })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      expect(
        await local.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
      });

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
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

  test('create(Database, { contents: Uint8Array, metadata: DatabaseMetadata })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      expect(
        await local.storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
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

  test('create(Database, { contents: Database, metadata: null })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(source, {
        contents: SQLITE_FIXTURE,
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      expect(
        await local.storage.create(selector, {
          contents: source,
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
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

  test('create(Database, { contents: Database, metadata: DatabaseMetadata })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      expect(
        await local.storage.create(selector, {
          contents: source,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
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

  test('create(Database, { contents: Database, metadata: null })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(source, {
        contents: SQLITE_FIXTURE,
        metadata: {
          createdAt: new Date().toISOString(),
        },
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      expect(
        await local.storage.create(selector, {
          contents: source,
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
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

  test('create(Database, { contents: Database, metadata: DatabaseMetadata })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      expect(
        await local.storage.create(selector, {
          contents: source,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).toBeInstanceOf(Database);

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        size: expect.any(Number),
        createdAt: expect.any(String),
      });

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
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

  test('create(Database, { contents: Database (non-existing), metadata: null })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, {
          contents: source,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the Database was not created on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Database (non-existing), metadata: DatabaseMetadata })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, {
          contents: source,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that the Database was not created on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: ByteStream, metadata: null })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: ByteStream, metadata: DatabaseMetadata })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Uint8Array, metadata: null })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: SQLITE_FIXTURE,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Uint8Array, metadata: DatabaseMetadata })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: SQLITE_FIXTURE,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database, metadata: null })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: source,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database, metadata: DatabaseMetadata })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: source,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (cached), metadata: null })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: source,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (cached), metadata: DatabaseMetadata })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: source,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (non-existing), metadata: null })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: source,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (non-existing), metadata: DatabaseMetadata })', async () => {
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: source,
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: ByteStream, metadata: null }) (invalid credentials)', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with an `InvalidCredentialsError`.
      expect(
        local.storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
        }),
      ).rejects.toThrow(InvalidCredentialsError);

      // Assert that the Database was not created on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Database was not created locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: ByteStream, metadata: null }) (missing credentials)', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `MissingCredentialsError`.
      expect(
        local.storage.create(selector, {
          contents: binaryToByteStream(SQLITE_FIXTURE),
        }),
      ).rejects.toThrow(MissingCredentialsError);

      // Assert that the Database was not created on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Database was not created locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace, { metadata: null })', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Namespace`.
      expect(await local.storage.create(selector)).toBeInstanceOf(Namespace);

      // Assert that the Namespace was created on the remote instance.
      expect(await remote.storage.has(selector)).toBe(true);

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({});

      // Assert that the Namespace is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace, { metadata: NamespaceMetadata })', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Namespace`.
      expect(
        await local.storage.create(selector, {
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).toBeInstanceOf(Namespace);

      // Assert that the Namespace was created on the remote instance.
      expect(await remote.storage.has(selector)).toBe(true);

      // Assert that the expected metadata is returned.
      expect(await remote.storage.getMetadata(selector)).toEqual({
        createdAt: expect.any(String),
      });

      // Assert that the Namespace is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace (existing), { metadata: null })', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Create the Namespace on the remote instance.
      await remote.storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector)).rejects.toThrow(ResourceExistsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace (existing), { metadata: NamespaceMetadata })', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Create the Namespace on the remote instance.
      await remote.storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).rejects.toThrow(ResourceExistsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace (non-existing parent), { metadata: null })', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(local.storage.create(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace (non-existing parent), { metadata: NamespaceMetadata })', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, {
          metadata: {
            createdAt: new Date().toISOString(),
          },
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace, { metadata: null }) (invalid credentials)', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with an `InvalidCredentialsError`.
      expect(local.storage.create(selector)).rejects.toThrow(InvalidCredentialsError);

      // Assert that the Namespace was not created on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Namespace was not created locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace, { metadata: null }) (missing credentials)', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `MissingCredentialsError`.
      expect(local.storage.create(selector)).rejects.toThrow(MissingCredentialsError);

      // Assert that the Namespace was not created on the remote instance.
      expect(await remote.storage.has(selector)).toBe(false);

      // Assert that the Namespace was not created locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
