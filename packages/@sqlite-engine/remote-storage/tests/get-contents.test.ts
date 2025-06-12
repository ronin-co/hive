import { describe, expect, test } from 'bun:test';
import { RemoteStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Resource, ResourceNotFoundError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { byteStreamToBinary } from '@sqlite-engine/streams';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';

describe('RemoteStorage', () => {
  test('getContents(Selector)', async () => {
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

      await remote.storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `.getContents(Selector)` resolves the expected contents.
      expect(
        local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).resolves.not.toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getContents(Selector (cached))', async () => {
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

      await local.storage.query(resource.selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `.getContents(Selector (cached))` resolves the expected contents.
      expect(
        (local.storage as RemoteStorage)
          .cache!.getContents(resource.selector)
          .then(byteStreamToBinary),
      ).resolves.not.toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('getContents(Selector (non-existent))', async () => {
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

      // Assert that `.getContents(Selector (non-existent))` rejects with
      // a `ResourceNotFoundError`.
      expect(local.storage.getContents(resource.selector)).rejects.toThrow(
        ResourceNotFoundError,
      );
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
