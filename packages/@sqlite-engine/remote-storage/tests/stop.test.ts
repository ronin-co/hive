import { describe, test } from 'bun:test';
import { RemoteStorage } from '@/index';
import {} from '@sqlite-engine/auth';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {} from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import getPort from 'get-port';
import { Engine } from 'sqlite-engine';

describe('RemoteStorage', () => {
  test('stop()', async () => {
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

      // Assert that `stop()` resolves.
      await local.stop();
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
