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
  test('free(Database)', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `free` resolves.
      expect(await local.storage.free(selector)).toBeUndefined();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('free(Database (missing))', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `free` resolves.
      expect(await local.storage.free(selector)).toBeUndefined();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('free(Namespace)', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `free` resolves.
      expect(await local.storage.free(selector)).toBeUndefined();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('free(Namespace (missing))', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `free` resolves.
      expect(await local.storage.free(selector)).toBeUndefined();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});

describe('RemoteStorage({ replication: { ... } })', () => {
  test('free(Database)', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `free` resolves.
      expect(await local.storage.free(selector)).toBeUndefined();

      // Assert that the Resource is no longer subscribed to.
      expect(local.storage.ws!.channels.get(selector.key)?.active).toEqual(false);

      // Assert that the Resource no longer exists in the replication storage.
      expect(await local.storage.replication!.storage.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('free(Database (missing))', async () => {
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

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `free` resolves.
      expect(await local.storage.free(selector)).toBeUndefined();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('free(Namespace)', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `free` resolves.
      expect(await local.storage.free(selector)).toBeUndefined();

      // Assert that the Resource is no longer subscribed to.
      expect(local.storage.ws!.channels.get(selector.key)?.active).toEqual(false);

      // Assert that the Resource no longer exists in the replication storage.
      expect(await local.storage.replication!.storage.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('free(Namespace (missing))', async () => {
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

    const selector = new Selector({
      type: 'namespace',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `free` resolves.
      expect(await local.storage.free(selector)).toBeUndefined();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
