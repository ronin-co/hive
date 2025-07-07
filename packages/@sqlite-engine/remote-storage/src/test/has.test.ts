import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Server } from '@sqlite-engine/server';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('has(Database)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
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

      // Assert that `has` resolves `true`.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the Resource is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Database (cached))', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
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

      // Assert that `has` resolves `true`.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the Resource is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Database (non-existent))', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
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

      // Assert that `has` resolves `false`.
      expect(await local.storage.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Namespace)', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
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

      // Assert that `has` resolves `true`.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the Resource is not replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Namespace (cached))', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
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

      // Assert that `has` resolves `true`.
      expect(await local.storage.has(selector)).toEqual(true);

      // Assert that the Resource is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('has(Namespace (non-existent))', async () => {
    // Setup -----------------------------------------------------------------
    const port = await getPort();

    const remote = await new Engine({
      storage: ({ events }) =>
        new MemoryStorage({
          events,
          driver: new BunDriver(),
        }),
    }).start();

    const server = new Server({
      port,
      storage: remote.storage,
      sockets: {
        events: remote.events,
      },
    }).start();

    const local = await new Engine({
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

      // Assert that `has` resolves `false`.
      expect(await local.storage.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
