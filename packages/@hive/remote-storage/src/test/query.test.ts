import { describe, expect, test } from 'bun:test';
import { sleep } from 'bun';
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
import { byteStreamToBinary } from 'hive/streams';
import { ARTIFICIAL_DELAY } from './replication/lib/util.ts';

describe('RemoteStorage', () => {
  test('query(Database, Transaction (read))', async () => {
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

      // Assert that `query` resolves the expected results.
      expect(
        await local.storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        { statement: { sql: 'SELECT 1', params: null, method: 'all' }, rows: [{ 1: 1 }] },
      ]);

      // Wait for the Resource to be replicated in the background.
      await sleep(ARTIFICIAL_DELAY);

      // Assert that the Resource is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);

      // Assert that the contents of the Resource are the same on all instances.
      expect(await local.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        await remote.storage.getContents(selector).then(byteStreamToBinary),
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database, Transaction (write))', async () => {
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

      // Assert that `query` resolves the expected results.
      expect(
        await local.storage.query<[{ 1: number }]>(selector, {
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
          rows: [],
        },
      ]);

      // Assert that the contents of the Resource were updated.
      expect(
        await local.storage.getContents(selector).then(byteStreamToBinary),
      ).not.toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource are the same on all instances.
      expect(await local.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        await remote.storage.getContents(selector).then(byteStreamToBinary),
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (cached), Transaction (read))', async () => {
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

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` resolves the expected results.
      expect(
        await local.storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        { statement: { sql: 'SELECT 1', params: null, method: 'all' }, rows: [{ 1: 1 }] },
      ]);

      // Assert that the Resource is replicated locally.
      expect(await (local.storage as RemoteStorage).cache!.has(selector)).toEqual(true);

      // Assert that the contents of the Resource are the same on all instances.
      expect(await local.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        await remote.storage.getContents(selector).then(byteStreamToBinary),
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (cached), Transaction (write))', async () => {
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

    await local.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` resolves the expected results.
      expect(
        await local.storage.query<[{ 1: number }]>(selector, {
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
          mode: 'DEFERRED',
        }),
      ).toEqual([
        {
          statement: {
            sql: 'CREATE TABLE samples (sample TEXT);',
            params: null,
            method: 'all',
          },
          rows: [],
        },
      ]);

      // Assert that the contents of the Resource were updated.
      expect(
        await local.storage.getContents(selector).then(byteStreamToBinary),
      ).not.toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource are the same on all instances.
      expect(await local.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        await remote.storage.getContents(selector).then(byteStreamToBinary),
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (non-existent), Transaction (read))', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (non-existent), Transaction (write))', async () => {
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

    try {
      // Test ------------------------------------------------------------------

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
          mode: 'DEFERRED',
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database, Transaction (read)) (invalid credentials)', async () => {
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

      // Assert that `query` rejects with an `InvalidCredentialsError`.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).rejects.toThrow(InvalidCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database, Transaction (read)) (missing credentials)', async () => {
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

      // Assert that `query` rejects with a `MissingCredentialsError`.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
          mode: 'DEFERRED',
        }),
      ).rejects.toThrow(MissingCredentialsError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
