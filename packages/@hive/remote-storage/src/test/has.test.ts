import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { Selector } from '@hive/sdk/selector';
import { Server } from '@hive/server';
import getPort from 'get-port';
import { RemoteStorage } from '@/index';

describe('RemoteStorage()', () => {
  test('has(Database)', async () => {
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

    const local = await new Hive<RemoteStorage>({
      storage: new RemoteStorage({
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

      // Assert that `has` resolves.
      expect(await local.storage.has(selector)).toBe(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Database (missing))', async () => {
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

    const local = await new Hive<RemoteStorage>({
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
      }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `has` resolves `false`.
      expect(await local.storage.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Namespace)', async () => {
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

    const local = await new Hive<RemoteStorage>({
      storage: new RemoteStorage({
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

      // Assert that `has` resolves `true`.
      expect(await local.storage.has(selector)).toBe(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Namespace (missing))', async () => {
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

    const local = await new Hive<RemoteStorage>({
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
      }),
    }).start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `has` resolves `false`.
      expect(await local.storage.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});

describe('RemoteStorage({ replication: { ... } })', () => {
  test('has(Database)', async () => {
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

    const local = await new Hive<RemoteStorage>({
      driver: new BunDriver(),
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
        replication: {
          storage: new MemoryStorage(),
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

      // Assert that `has` resolves `true`.
      expect(await local.storage.has(selector)).toBe(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Database (missing))', async () => {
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

    const local = await new Hive<RemoteStorage>({
      driver: new BunDriver(),
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
        replication: {
          storage: new MemoryStorage(),
        },
      }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `has` resolves `false`.
      expect(await local.storage.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Namespace)', async () => {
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

    const local = await new Hive<RemoteStorage>({
      driver: new BunDriver(),
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
        replication: {
          storage: new MemoryStorage(),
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

      // Assert that `has` resolves `true`.
      expect(await local.storage.has(selector)).toBe(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Namespace (missing))', async () => {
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

    const local = await new Hive<RemoteStorage>({
      driver: new BunDriver(),
      storage: new RemoteStorage({
        remote: `http://localhost:${port}/api`,
        replication: {
          storage: new MemoryStorage(),
        },
      }),
    }).start();

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `has` resolves `false`.
      expect(await local.storage.has(selector)).toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
