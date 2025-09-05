import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { Server } from '@hive/server';
import { WebSocketClient } from '@hive/sockets';
import { binaryToByteStream, byteStreamToBinary } from '@hive/streams';
import getPort from 'get-port';
import { RemoteStorage } from '@/index';

describe('RemoteStorage()', () => {
  test('create(Database, { contents: null })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: null,
      });

      // Assert that the expected Resource is returned.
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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: ByteStream })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves a `Database`.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Uint8Array })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Database (open) })', async () => {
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

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: source,
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Database (remote) })', async () => {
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

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: source,
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Database (missing) })', async () => {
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
      expect(await remote.storage.has(selector)).toEqual(false);

      // Assert that the Database was not created on the local instance.
      expect(await local.storage.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: null })', async () => {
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

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: null,
        }),
      ).rejects.toThrow(ResourceExistsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: ByteStream })', async () => {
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

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, { contents: binaryToByteStream(SQLITE_FIXTURE) }),
      ).rejects.toThrow(ResourceExistsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Uint8Array })', async () => {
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

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, { contents: SQLITE_FIXTURE }),
      ).rejects.toThrow(ResourceExistsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (open) })', async () => {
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

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      await local.storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (remote) })', async () => {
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

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(source, { contents: SQLITE_FIXTURE });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (missing) })', async () => {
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

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: null })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, {
          contents: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: ByteStream })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, { contents: binaryToByteStream(SQLITE_FIXTURE) }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: Uint8Array })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, { contents: SQLITE_FIXTURE }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: Database (remote) })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(source, { contents: SQLITE_FIXTURE });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: Database (missing) })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace)', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves`.
      const { resource, metadata } = await local.storage.create(selector);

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

      // Assert that the Namespace was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the Namespace was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace (existing))', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector)).rejects.toThrow(ResourceExistsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace (missing parent))', async () => {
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

      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });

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
});

describe('RemoteStorage({ replication: { ... } })', () => {
  test('create(Database, { contents: null })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: null,
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: ByteStream })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Uint8Array })', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Database (open) })', async () => {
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

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: source,
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Database (remote) })', async () => {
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

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: source,
      });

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

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the remote instance has the expected contents.
      expect(
        await remote.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Database was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the local instance has the expected contents.
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database, { contents: Database (missing) })', async () => {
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
      expect(await remote.storage.has(selector)).toEqual(false);

      // Assert that the Database was not created on the local instance.
      expect(await local.storage.has(selector)).toEqual(false);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: null })', async () => {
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

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: null,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: ByteStream })', async () => {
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

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, { contents: binaryToByteStream(SQLITE_FIXTURE) }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Uint8Array })', async () => {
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

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, { contents: SQLITE_FIXTURE }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (open) })', async () => {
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

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      await local.storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (remote) })', async () => {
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

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(source, { contents: SQLITE_FIXTURE });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (existing), { contents: Database (missing) })', async () => {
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

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: null })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, {
          contents: null,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: ByteStream })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, { contents: binaryToByteStream(SQLITE_FIXTURE) }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: Uint8Array })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.create(selector, { contents: SQLITE_FIXTURE }),
      ).rejects.toThrow(ResourceNotFoundError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: Database (remote) })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      await remote.storage.create(source, { contents: SQLITE_FIXTURE });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Database (missing parent), { contents: Database (missing) })', async () => {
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
      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });
      const source = new Selector({ type: 'database', id: crypto.randomUUID() });
      const selector = new Selector({
        parent,
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace)', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector);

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

      // Assert that the Namespace was created on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(true);

      // Assert that the Namespace was created on the local instance.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace (existing))', async () => {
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

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector)).rejects.toThrow(ResourceExistsError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Namespace (missing parent))', async () => {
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

      const parent = new Selector({ type: 'namespace', id: crypto.randomUUID() });

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
        parent,
      });

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(local.storage.create(selector)).rejects.toThrow(ResourceNotFoundError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);
      expect(local.storage.ws!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.ws!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
