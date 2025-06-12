import { describe, expect, test } from 'bun:test';
import { RemoteStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Resource, ResourceNotFoundError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';

describe('RemoteStorage', () => {
  test('getSize(Selector)', async () => {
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

      // Assert that `.getSize(Selector)` resolves the expected size.
      expect(local.storage.getSize(resource.selector)).resolves.toEqual(
        SQLITE_FIXTURE.length,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getSize(Selector (cached))', async () => {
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

      // Assert that `.getSize(Selector (cached))` resolves the expected size.
      expect(local.storage.getSize(resource.selector)).resolves.toEqual(
        SQLITE_FIXTURE.length,
      );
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

      // Assert that `.getSize(Selector (non-existent))` rejects with
      // a `ResourceNotFoundError`.
      expect(local.storage.getSize(resource.selector)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
