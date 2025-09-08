import { describe, expect, test } from 'bun:test';
import { api } from '@hive/api';
import { BunDriver } from '@hive/bun-driver';
import { Hive } from '@hive/hive';
import { MemoryStorage } from '@hive/memory-storage';
import { ResourceNotFoundError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { SQLITE_FIXTURE } from '@hive/sdk/sqlite';
import { Server } from '@hive/server';
import { byteStreamToBinary } from '@hive/streams';
import { sleep } from 'bun';
import getPort from 'get-port';
import { RemoteStorage } from '@/index';
import { ARTIFICIAL_DELAY } from './integration/lib/util';

describe('RemoteStorage()', () => {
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

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
        }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` resolves.
      expect(
        await local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'SELECT 1',
              params: null,
              method: 'all',
            },
          ],
        }),
      ).toEqual([
        {
          statement: { sql: 'SELECT 1', params: null, method: 'all' },
          rows: [{ 1: 1 }],
        },
      ]);

      // Assert that the Resource has not been modified.
      expect(await local.storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });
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

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
        }),
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` returns the expected results.
      expect(
        await local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'all',
            },
          ],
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

      // Assert that the Resource has been modified.
      expect(await local.storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: expect.any(Date),
      });
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (missing), Transaction (read))', async () => {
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

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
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
        local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (missing), Transaction (write))', async () => {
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

    const local = await new Hive<RemoteStorage>({
      storage: ({ events }) =>
        new RemoteStorage({
          events,
          remote: `http://localhost:${port}/api`,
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
        local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});

describe('RemoteStorage({ replication: { ... } })', () => {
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

    const local = await new Hive<RemoteStorage>({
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
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` resolves.
      expect(
        await local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'SELECT 1',
              params: null,
              method: 'all',
            },
          ],
        }),
      ).toEqual([
        {
          statement: { sql: 'SELECT 1', params: null, method: 'all' },
          rows: [{ 1: 1 }],
        },
      ]);

      await sleep(ARTIFICIAL_DELAY);

      // Assert that the Resource has not been modified.
      expect(await local.storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: null,
      });

      // Assert that the Resource has been replicated.
      expect(await local.storage.replication?.storage.has(selector)).toEqual(true);

      // Assert that the replicated Resource contains expected contents.
      expect(
        await local.storage.replication?.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).toEqual(SQLITE_FIXTURE);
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

    const local = await new Hive<RemoteStorage>({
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
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    await remote.storage.create(selector);

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` returns the expected results.
      expect(
        await local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            {
              sql: 'CREATE TABLE samples (sample TEXT);',
              params: null,
              method: 'all',
            },
          ],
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

      await sleep(ARTIFICIAL_DELAY);

      // Assert that the Resource has been modified.
      expect(await local.storage.getMetadata(selector)).toEqual({
        key: selector.key,
        type: 'database',
        parent: null,
        size: expect.any(Number),
        indexedAt: expect.any(Date),
        createdAt: expect.any(Date),
        modifiedAt: expect.any(Date),
      });

      // Assert that the Resource has been replicated.
      expect(await local.storage.replication?.storage.has(selector)).toEqual(true);

      // Assert that the replicated Resource contains expected contents.
      expect(
        await local.storage.replication?.storage
          .getContents(selector)
          .then(({ contents }) => byteStreamToBinary(contents)),
      ).not.toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (missing), Transaction (read))', async () => {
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

    const local = await new Hive<RemoteStorage>({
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
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [{ sql: 'SELECT 1', params: null, method: 'all' }],
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (missing), Transaction (write))', async () => {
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

    const local = await new Hive<RemoteStorage>({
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
    }).start();

    const selector = new Selector({
      type: 'database',
      id: crypto.randomUUID(),
    });

    try {
      // Test ------------------------------------------------------------------

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query(selector, {
          mode: 'DEFERRED',
          statements: [
            { sql: 'CREATE TABLE samples (sample TEXT);', params: null, method: 'all' },
          ],
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
