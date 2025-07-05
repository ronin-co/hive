import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { ResourceNotFoundError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { byteStreamToBinary } from '@sqlite-engine/streams';
import { sleep } from 'bun';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';
import { RemoteStorage } from '@/index';
import { ARTIFICIAL_DELAY } from './replication/lib/util.ts';

describe('RemoteStorage', () => {
  test('query(Database, Query (read))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `query` resolves the expected results.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Wait for the Resource to be replicated in the background.
      await sleep(ARTIFICIAL_DELAY);

      // Assert that the Resource is replicated locally.
      expect((local.storage as RemoteStorage).cache!.has(selector)).resolves.toEqual(
        true,
      );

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

  test('query(Database, Query (write))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `query` resolves the expected results.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([
        {
          statement: 'CREATE TABLE samples (sample TEXT);',
          rows: [],
        },
      ]);

      // Assert that the contents of the Resource were updated.
      expect(
        local.storage.getContents(selector).then(byteStreamToBinary),
      ).resolves.not.toEqual(SQLITE_FIXTURE);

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

  test('query(Database (cached), Query (read))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `query` resolves the expected results.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Assert that the Resource is replicated locally.
      expect((local.storage as RemoteStorage).cache!.has(selector)).resolves.toEqual(
        true,
      );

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

  test('query(Database (cached), Query (write))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(selector, {
        contents: SQLITE_FIXTURE,
      });

      // Assert that `query` resolves the expected results.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([
        {
          statement: 'CREATE TABLE samples (sample TEXT);',
          rows: [],
        },
      ]);

      // Assert that the contents of the Resource were updated.
      expect(
        local.storage.getContents(selector).then(byteStreamToBinary),
      ).resolves.not.toEqual(SQLITE_FIXTURE);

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

  test('query(Database (non-existent), Query (read))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Database (non-existent), Query (write))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `query` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query<[{ 1: number }]>(selector, {
          statements: ['CREATE TABLE samples (sample TEXT);'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
