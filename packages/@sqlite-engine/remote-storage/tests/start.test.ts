import { describe, expect, test } from 'bun:test';
import { RemoteStorage } from '@/index';
import { StaticCredentials, StaticValidator } from '@sqlite-engine/auth';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { InvalidCredentialsError, MissingCredentialsError } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import getPort from 'get-port';
import { Engine } from 'sqlite-engine';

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

  // biome-ignore lint/suspicious/noSkippedTests: TODO: Implement with auth.
  test.skip('start() (missing credentials)', async () => {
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
      auth: {
        validators: [new StaticValidator(['super-secret'])],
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

      // Assert that `start()` rejects with a `MissingCredentialsError`.
      expect(local.start()).rejects.toThrow(MissingCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  // biome-ignore lint/suspicious/noSkippedTests: TODO: Implement with auth.
  test.skip('start() (invalid credentials)', async () => {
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
      auth: {
        validators: [new StaticValidator(['super-secret'])],
      },
    }).start();

    const local = new Engine({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: {
            host: `http://localhost:${port}`,
            auth: {
              credentials: new StaticCredentials(crypto.randomUUID()),
            },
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

      // Assert that `start()` rejects with a `InvalidCredentialsError`.
      expect(local.start()).rejects.toThrow(InvalidCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
