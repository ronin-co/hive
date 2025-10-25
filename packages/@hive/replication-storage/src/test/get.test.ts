import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { Database } from '@hive/sdk/database';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Namespace } from '@hive/sdk/namespace';
import { Selector } from '@hive/sdk/selector';
import { Server } from '@hive/server';
import { sleep } from 'bun';
import getPort from 'get-port';
import { ReplicationStorage } from '@/index';
import { ARTIFICIAL_DELAY } from './integration/lib/util';

describe('ReplicationStorage()', () => {
  test('get(Database)', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    await sleep(ARTIFICIAL_DELAY);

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
        modifiedAt: expect.any(Date),
      });

      // Assert that a WebSocket connection is open.
      expect(local.storage.wsc).toBeDefined();
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the Resource was subscribed to.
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

  test('get(Database (missing))', async () => {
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

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('get(Namespace)', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    await sleep(ARTIFICIAL_DELAY);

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
      expect(local.storage.wsc).toBeDefined();
      expect(local.storage.wsc!.state).toBe('connected');

      // Assert that the Resource was subscribed to.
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

  test('get(Namespace (missing))', async () => {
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

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });
});
