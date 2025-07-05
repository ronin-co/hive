import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { ResourceNotFoundError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('list()', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      // Assert that `.list()` resolves an empty array.
      expect(local.storage.list()).resolves.toEqual([]);

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(parent, {
        contents: SQLITE_FIXTURE,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      await remote.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `list` resolves only the parent Resource.
      expect(
        local.storage.list().then((res) => res.map((selector) => selector.key)),
      ).resolves.toEqual([parent.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: null })', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      // Assert that `.list()` resolves an empty array.
      expect(local.storage.list({ parent: null })).resolves.toEqual([]);

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(parent, {
        contents: SQLITE_FIXTURE,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      await remote.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `list` resolves only the parent Resource.
      expect(
        local.storage
          .list({ parent: null })
          .then((res) => res.map((selector) => selector.key)),
      ).resolves.toEqual([parent.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database })', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(parent, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `list` resolves an empty array.
      expect(local.storage.list({ parent })).resolves.toEqual([]);

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      await remote.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `list` resolves only the child Resource.
      expect(
        local.storage.list({ parent }).then((res) => res.map((selector) => selector.key)),
      ).resolves.toEqual([resource.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database (cached) })', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(parent, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `list` resolves an empty array.
      expect(local.storage.list({ parent })).resolves.toEqual([]);

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
        parent,
      });

      await local.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `list` resolves only the child Resource.
      expect(
        local.storage.list({ parent }).then((res) => res.map((selector) => selector.key)),
      ).resolves.toEqual([resource.key]);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('list({ parent: Database (non-existing) })', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const parent = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `list` rejects with a `ResourceNotFoundError`.
      expect(local.storage.list({ parent })).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
