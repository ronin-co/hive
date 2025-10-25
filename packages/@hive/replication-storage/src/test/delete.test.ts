import { describe, expect, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { Server } from '@hive/server';
import { sleep } from 'bun';
import getPort from 'get-port';
import { ReplicationStorage } from '@/index';
import { ARTIFICIAL_DELAY } from './integration/lib/util';

describe('ReplicationStorage()', () => {
  test('delete(Database)', async () => {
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

    await local.storage.create(selector);

    await sleep(ARTIFICIAL_DELAY);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `delete` resolves.
      expect(await local.storage.delete(selector)).toBeUndefined();

      // Assert that the Database was deleted on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(false);

      // Assert that the Database was deleted on the local instance.
      expect(await local.storage.has(selector)).toEqual(false);

      // Assert that the Resource is no longer subscribed to.
      expect(local.storage.wsc.channels.get(selector.key)).toBeUndefined();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('delete(Database (missing))', async () => {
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

      // Assert that `delete` rejects with a `ResourceNotFoundError`.
      expect(local.storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('delete(Namespace)', async () => {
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

    await local.storage.create(selector);

    await sleep(ARTIFICIAL_DELAY);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `delete` resolves.
      expect(await local.storage.delete(selector)).toBeUndefined();

      // Assert that the Namespace was deleted on the remote instance.
      expect(await remote.storage.has(selector)).toEqual(false);

      // Assert that the Namespace was deleted on the local instance.
      expect(await local.storage.has(selector)).toEqual(false);

      // Assert that the Resource is no longer subscribed to.
      expect(local.storage.wsc!.channels.get(selector.key)).toBeUndefined();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();

      await rm(tmpDir, { recursive: true }).catch((err) => {
        if (err.code === 'ENOENT') return;
      });
    }
  });

  test('delete(Namespace (missing))', async () => {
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

      // Assert that `delete` rejects with a `ResourceNotFoundError`.
      expect(local.storage.delete(selector)).rejects.toThrow(ResourceNotFoundError);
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
