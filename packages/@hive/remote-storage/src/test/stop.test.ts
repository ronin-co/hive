import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { Server } from '@hive/server';
import getPort from 'get-port';
import { RemoteStorage } from '@/index';

describe('RemoteStorage()', () => {
  test('stop()', async () => {
    // Setup -----------------------------------------------------------------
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

    const local = new Hive<RemoteStorage>({
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
      }),
    });

    await local.start();

    try {
      // Test ------------------------------------------------------------------

      // Assert that `stop()` resolves.
      await local.stop();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('stop() (already stopped)', async () => {
    // Setup -----------------------------------------------------------------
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

    const local = new Hive<RemoteStorage>({
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
      }),
    });

    await local.start();

    try {
      // Test ------------------------------------------------------------------

      // Assert that `stop()` resolves.
      await local.stop();

      // Assert that `stop()` resolves.
      await local.stop();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});

describe('RemoteStorage({ replication: { ... } })', () => {
  test('stop()', async () => {
    // Setup -----------------------------------------------------------------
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

    const local = new Hive<RemoteStorage>({
      driver: new BunDriver(),
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
        replication: {
          storage: new MemoryStorage(),
        },
      }),
    });

    await local.start();

    try {
      // Test ------------------------------------------------------------------

      // Assert that `stop()` resolves.
      await local.stop();

      // Assert that the WebSocket connection is closed.
      expect(local.storage.wsc).toBeNull();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('stop() (already stopped)', async () => {
    // Setup -----------------------------------------------------------------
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

    const local = new Hive<RemoteStorage>({
      driver: new BunDriver(),
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
        replication: {
          storage: new MemoryStorage(),
        },
      }),
    });

    await local.start();

    try {
      // Test ------------------------------------------------------------------

      // Assert that `stop()` resolves.
      await local.stop();

      // Assert that `stop()` resolves.
      await local.stop();

      // Assert that the WebSocket connection is closed.
      expect(local.storage.wsc).toBeNull();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
