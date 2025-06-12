import { describe, expect, test } from 'bun:test';
import { RemoteStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Resource, ResourceNotFoundError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { byteStreamToBinary } from '@sqlite-engine/streams';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';

describe('RemoteStorage', () => {
  test('get(Selector)', async () => {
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

      const resource = new Resource({
        storage: local.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await remote.storage.create(resource.selector, SQLITE_FIXTURE);

      // Assert that `.get(Selector)` resolves the expected Resource.
      expect(local.storage.get(resource.selector)).resolves.toBeInstanceOf(Resource);

      // Assert that the Resource is replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Selector (cached))', async () => {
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

      const resource = new Resource({
        storage: local.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await local.storage.create(resource.selector, SQLITE_FIXTURE);

      // Assert that `.get(Selector (cached))` resolves the expected Resource.
      expect(local.storage.get(resource.selector)).resolves.toBeInstanceOf(Resource);

      // Assert that the Resource is replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toEqual(true);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('get(Selector (cached but stale))', async () => {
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

      const resource = new Resource({
        storage: local.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await local.storage.create(resource.selector, SQLITE_FIXTURE);

      // Modify the Resource in the cache so that its contents differ.
      await (local.storage as RemoteStorage).cache!.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `.get(Selector (cached but stale))` resolves the expected Resource.
      expect(local.storage.get(resource.selector)).resolves.toBeInstanceOf(Resource);

      // Assert that the Resource is replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toEqual(true);

      // Assert that the replicated Resource now has the correct state.
      expect(
        (local.storage as RemoteStorage)
          .cache!.getContents(resource.selector)
          .then(byteStreamToBinary),
      ).resolves.toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getSize(Selector (non-existent))', async () => {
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

      const resource = new Resource({
        storage: local.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Assert that `.get(Selector (non-existent))` rejects with
      // a `ResourceNotFoundError`.
      expect(local.storage.get(resource.selector)).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
