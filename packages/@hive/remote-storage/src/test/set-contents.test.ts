import { describe, expect, test } from 'bun:test';
import getPort from 'get-port';
import { Hive } from 'hive';
import { api } from 'hive/api';
import { BunDriver } from 'hive/bun-driver';
import { MemoryStorage } from 'hive/memory-storage';
import { RemoteStorage } from 'hive/remote-storage';
import {
  InvalidCredentialsError,
  MissingCredentialsError,
  ResourceNotFoundError,
} from 'hive/sdk/errors';
import { Selector } from 'hive/sdk/selector';
import { SQLITE_FIXTURE } from 'hive/sdk/sqlite';
import { Server } from 'hive/server';
import { StaticAuth } from 'hive/static-auth';
import { binaryToByteStream, byteStreamToBinary } from 'hive/streams';

describe('RemoteStorage', () => {
  test('setContents(Database, ByteStream)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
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

      // Modify the contents of the Resource.
      await remote.storage.query(selector, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` resolves.
      expect(
        await local.storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).toBeUndefined();

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the contents of the Resource were updated on the local instance.
      expect(await local.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database, Uint8Array)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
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

      // Modify the contents of the Resource.
      await remote.storage.query(selector, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` resolves.
      expect(await local.storage.setContents(selector, SQLITE_FIXTURE)).toBeUndefined();

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the contents of the Resource were updated on the local instance.
      expect(await local.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database, Database)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const source = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(source);

    const resource = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(resource);

    try {
      // Test ------------------------------------------------------------------

      // Modify the target Resource.
      await remote.storage.query(resource, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` resolves.
      expect(await local.storage.setContents(resource, source)).toBeUndefined();

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(await remote.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the contents of the Resource were updated on the local instance.
      expect(await local.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database (cached), Database)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const source = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(source);

    const resource = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(resource);

    try {
      // Test ------------------------------------------------------------------

      // Modify the target Resource.
      await remote.storage.query(resource, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` resolves.
      expect(await local.storage.setContents(resource, source)).toBeUndefined();

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(await remote.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the contents of the Resource were updated on the local instance.
      expect(await local.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database, Database (non-existent))', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const source = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const resource = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(resource);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(local.storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database (cached), ByteStream)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const resource = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(resource);

    try {
      // Test ------------------------------------------------------------------

      // Modify the target Resource.
      await local.storage.query(resource, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` resolves.
      expect(
        await local.storage.setContents(resource, binaryToByteStream(SQLITE_FIXTURE)),
      ).toBeUndefined();

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(await remote.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the contents of the Resource were updated on the local instance.
      expect(await local.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database (cached), Uint8Array)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const resource = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(resource);

    try {
      // Test ------------------------------------------------------------------

      // Modify the target Resource.
      await local.storage.query(resource, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents(Selector (cached), Uint8Array)` resolves.
      await local.storage.setContents(resource, SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(await remote.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the contents of the Resource were updated on the local instance.
      expect(await local.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database (cached), Database)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const source = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(source);

    const resource = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(resource);

    try {
      // Test ------------------------------------------------------------------

      // Modify the target Resource.
      await local.storage.query(resource, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` resolves.
      expect(await local.storage.setContents(resource, source)).toBeUndefined();

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(await remote.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the contents of the Resource were updated on the local instance.
      expect(await local.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database (cached), Database (cached))', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const source = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(source);

    const resource = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(resource);

    try {
      // Test ------------------------------------------------------------------

      // Modify the target Resource.
      await local.storage.query(resource, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` resolves.
      expect(await local.storage.setContents(resource, source)).toBeUndefined();

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(await remote.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the contents of the Resource were updated on the local instance.
      expect(await local.storage.getContents(resource).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database (cached), Database (non-existent))', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          cache: ({ logger }) =>
            new MemoryStorage({
              logger,
              driver: new BunDriver(),
            }),
        }),
    }).start();

    const source = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    const resource = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await local.storage.create(resource);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `setContents` rejects with a `ResourceNotFoundError`.
      expect(local.storage.setContents(resource, source)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database, ByteStream) (invalid credentials)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          token: 'invalid',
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

      // Modify the contents of the Resource.
      await remote.storage.query(selector, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` rejects with an `InvalidCredentialsError`.
      expect(
        local.storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(InvalidCredentialsError);

      // Assert that the contents of the Resource were not updated on the
      // remote instance.
      expect(
        await remote.storage.getContents(selector).then(byteStreamToBinary),
      ).not.toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Database, ByteStream) (missing credentials)', async () => {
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

    const local = await new Hive({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
          token: null,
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

      // Modify the contents of the Resource.
      await remote.storage.query(selector, {
        statements: [
          {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
        ],
        mode: 'DEFERRED',
      });

      // Assert that `setContents` rejects with a `MissingCredentialsError`.
      expect(
        local.storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(MissingCredentialsError);

      // Assert that the contents of the Resource were not updated on the
      // remote instance.
      expect(
        await remote.storage.getContents(selector).then(byteStreamToBinary),
      ).not.toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were not updated on the
      // local instance.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
