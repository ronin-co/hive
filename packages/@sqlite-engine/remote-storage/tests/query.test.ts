import { describe, expect, test } from 'bun:test';
import { RemoteStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Resource, ResourceNotFoundError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { byteStreamToBinary } from '@sqlite-engine/streams';
import { sleep } from 'bun';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';
import { ARTIFICIAL_DELAY } from './replication/lib/util.ts';

describe('RemoteStorage', () => {
  test('query(Selector, Query (read))', async () => {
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

      // Assert that `.query(Selector, Query (read))` resolves the expected results.
      expect(
        local.storage.query<[{ 1: number }]>(resource.selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Wait for the Resource to be replicated in the background.
      await sleep(ARTIFICIAL_DELAY);

      // Assert that the Resource is replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toEqual(true);

      // Assert that the contents of the Resource are the same on all instances.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Selector, Query (write))', async () => {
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

      // Assert that `.query(Selector, Query (write))` resolves the expected results.
      expect(
        local.storage.query<[{ 1: number }]>(resource.selector, {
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
        local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).resolves.not.toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource are the same on all instances.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Selector (cached), Query (read))', async () => {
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

      // Assert that `.query(Selector (cached), Query (read))` resolves the expected results.
      expect(
        local.storage.query<[{ 1: number }]>(resource.selector, {
          statements: ['SELECT 1'],
          transaction: 'DEFERRED',
          raw: false,
        }),
      ).resolves.toEqual([{ statement: 'SELECT 1', rows: [{ 1: 1 }] }]);

      // Assert that the Resource is replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toEqual(true);

      // Assert that the contents of the Resource are the same on all instances.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Selector (cached), Query (write))', async () => {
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

      // Assert that `.query(Selector, Query (write))` resolves the expected results.
      expect(
        local.storage.query<[{ 1: number }]>(resource.selector, {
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
        local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).resolves.not.toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource are the same on all instances.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('query(Selector, Query)', async () => {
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

      // Assert that `.query(Selector, Query)` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.query<[{ 1: number }]>(resource.selector, {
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
