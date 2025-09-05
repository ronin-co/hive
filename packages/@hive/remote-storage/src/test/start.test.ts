import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { InvalidCredentialsError, MissingCredentialsError } from '@hive/sdk/errors';
import { Server } from '@hive/server';
import { WebSocketClient } from '@hive/sockets';
import { StaticAuth } from '@hive/static-auth';
import getPort from 'get-port';
import { RemoteStorage } from '@/index';

describe('RemoteStorage()', () => {
  test('start()', async () => {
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

    const local = new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
        }),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` resolves.
      await local.start();

      // Assert that no WebSocket connection was opened.
      expect(local.storage.ws).toBeNull();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('start() (already started)', async () => {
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

    const local = new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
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

  test('start() (missing credentials)', async () => {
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
      auth: new StaticAuth(['super-secret']),
      route: (router) => router.route('/api', api()),
    }).start();

    const local = new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          token: null,
        }),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` rejects with a `MissingCredentialsError`.
      expect(local.start()).rejects.toThrow(MissingCredentialsError);

      // Assert that no WebSocket connection was opened.
      expect(local.storage.ws).toBeNull();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('start() (invalid credentials)', async () => {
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
      auth: new StaticAuth(['super-secret']),
      route: (router) => router.route('/api', api()),
    }).start();

    const local = new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          token: 'invalid',
        }),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` rejects with a `InvalidCredentialsError`.
      expect(local.start()).rejects.toThrow(InvalidCredentialsError);

      // Assert that no WebSocket connection was opened.
      expect(local.storage.ws).toBeNull();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});

describe('RemoteStorage({ replication: { ... } })', () => {
  test('start()', async () => {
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

    const local = new Hive<RemoteStorage>({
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
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` resolves.
      await local.start();

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);

      // Assert that the WebSocket connection is connected.
      expect(local.storage.ws!.state).toBe('connected');
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('start() (already started)', async () => {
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

    const local = new Hive<RemoteStorage>({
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
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` resolves.
      await local.start();

      // Assert that a WebSocket connection was opened.
      expect(local.storage.ws).toBeInstanceOf(WebSocketClient);

      // Assert that the WebSocket connection is connected.
      expect(local.storage.ws!.state).toBe('connected');
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('start() (missing credentials)', async () => {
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
      auth: new StaticAuth(['super-secret']),
      route: (router) => router.route('/api', api()),
    }).start();

    const local = new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          token: null,
        }),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` rejects with a `MissingCredentialsError`.
      expect(local.start()).rejects.toThrow(MissingCredentialsError);

      // Assert that no WebSocket connection is left dangling.
      expect(local.storage.ws).toBeNull();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('start() (invalid credentials)', async () => {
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
      auth: new StaticAuth(['super-secret']),
      route: (router) => router.route('/api', api()),
    }).start();

    const local = new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          token: 'invalid',
        }),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `start()` rejects with a `InvalidCredentialsError`.
      expect(local.start()).rejects.toThrow(InvalidCredentialsError);

      // Assert that no WebSocket connection is left dangling.
      expect(local.storage.ws).toBeNull();
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
