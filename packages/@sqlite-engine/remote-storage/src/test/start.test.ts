import { describe, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Server } from '@sqlite-engine/server';
import getPort from 'get-port';
import { Engine } from 'sqlite-engine';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('start()', async () => {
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

    const local = new Engine({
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
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` resolves.
      await local.start();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('start() (already started)', async () => {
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

    const local = new Engine({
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
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` resolves.
      await local.start();

      // Assert that `start()` resolves.
      await local.start();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
