import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { Database } from '@hive/sdk/database';
import { ResourceExistsError, ResourceNotFoundError } from '@hive/sdk/errors';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { getCompactedFixture } from '@hive/sdk/test-fixtures';
import { Server } from '@hive/server';
import { binaryToByteStream, byteStreamToBinary } from '@hive/streams';
import { WebSocketClient } from '@juriadams/sockets';
import { sleep } from 'bun';
import getPort from 'get-port';
import { ReplicationStorage } from '@/index';
import { ARTIFICIAL_DELAY } from './integration/lib/util';

describe('ReplicationStorage()', () => {
  test('create(Database, { contents: null })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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

      await sleep(ARTIFICIAL_DELAY);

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

      // Assert that the local instance has the expected contents (compacted by SQLite).
      expect(
        await local.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(await getCompactedFixture());

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database, { contents: ByteStream })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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

      await sleep(ARTIFICIAL_DELAY);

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
      ).toEqual(await getCompactedFixture());

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database, { contents: Uint8Array })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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

      await sleep(ARTIFICIAL_DELAY);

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
      ).toEqual(await getCompactedFixture());

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database, { contents: Database (open) })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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

      await sleep(ARTIFICIAL_DELAY);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: source,
      });

      await sleep(ARTIFICIAL_DELAY);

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
      ).toEqual(await getCompactedFixture());

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database, { contents: Database (remote) })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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

      await sleep(ARTIFICIAL_DELAY);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `create` resolves.
      const { resource, metadata } = await local.storage.create(selector, {
        contents: source,
      });

      await sleep(ARTIFICIAL_DELAY);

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
      ).toEqual(await getCompactedFixture());

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database, { contents: Database (missing) })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (existing), { contents: null })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      await sleep(ARTIFICIAL_DELAY);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, {
          contents: null,
        }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (existing), { contents: ByteStream })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      await sleep(ARTIFICIAL_DELAY);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, { contents: binaryToByteStream(SQLITE_FIXTURE) }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (existing), { contents: Uint8Array })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      await sleep(ARTIFICIAL_DELAY);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(
        local.storage.create(selector, { contents: SQLITE_FIXTURE }),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (existing), { contents: Database (open) })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      await local.storage.create(source, {
        contents: binaryToByteStream(SQLITE_FIXTURE),
      });

      await sleep(ARTIFICIAL_DELAY);

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      await sleep(ARTIFICIAL_DELAY);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (existing), { contents: Database (remote) })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(source, { contents: SQLITE_FIXTURE });

      await sleep(ARTIFICIAL_DELAY);

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      await sleep(ARTIFICIAL_DELAY);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (existing), { contents: Database (missing) })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const source = new Selector({ type: 'database', id: crypto.randomUUID() });

      const selector = new Selector({ type: 'database', id: crypto.randomUUID() });

      await remote.storage.create(selector, { contents: SQLITE_FIXTURE });

      await sleep(ARTIFICIAL_DELAY);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (missing parent), { contents: null })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (missing parent), { contents: ByteStream })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (missing parent), { contents: Uint8Array })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (missing parent), { contents: Database (remote) })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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

      await sleep(ARTIFICIAL_DELAY);

      // Assert that `create` rejects with a `ResourceNotFoundError`.
      expect(local.storage.create(selector, { contents: source })).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Database (missing parent), { contents: Database (missing) })', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();
      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Namespace)', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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

      await sleep(ARTIFICIAL_DELAY);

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
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Namespace (existing))', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
      }),
    }).start();

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'namespace',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector);

      await sleep(ARTIFICIAL_DELAY);

      // Assert that `create` rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector)).rejects.toThrow(ResourceExistsError);

      // Assert that a WebSocket connection was opened.
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('create(Namespace (missing parent))', async () => {
    // Setup -----------------------------------------------------------------
    const tmpDir = resolvePath('.test', crypto.randomUUID());

    const port = await getPort();

    const remote = await new Hive({
      driver: new BunDriver(),
      storage: new MemoryStorage(),
    }).start();

    const server = await new Server({
      port,
      storage: remote.storage,
      events: remote.events,
      route: (router) => router.route('/api', api()),
    }).start();

    const local = await new Hive<ReplicationStorage>({
      driver: new BunDriver(),
      storage: new ReplicationStorage({
        remote: `http://localhost:${port}/api`,
        dir: tmpDir,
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
      expect(local.storage.wsc).toBeInstanceOf(WebSocketClient);
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the created Resource was not subscribed to.
      expect(local.storage.wsc!.channels.has(selector.key)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });
});
