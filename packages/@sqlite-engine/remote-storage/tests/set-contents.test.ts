import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { Resource, ResourceNotFoundError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('setContents(Selector, ByteStream)', async () => {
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

      // Assert that `setContents(Selector, ByteStream)` resolves.
      await local.storage.setContents(
        resource.selector,
        binaryToByteStream(SQLITE_FIXTURE),
      );

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the local instance.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector, Uint8Array)', async () => {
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

      // Assert that `setContents(Selector, Uint8Array)` resolves.
      await local.storage.setContents(resource.selector, SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the local instance.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector, Selector)', async () => {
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

      const source = new Resource({
        storage: remote.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await remote.storage.create(source.selector, SQLITE_FIXTURE);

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

      // Assert that `setContents(Selector, Selector)` resolves.
      await local.storage.setContents(resource.selector, source.selector);

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the local instance.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector, Selector (cached))', async () => {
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

      const source = new Resource({
        storage: remote.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await local.storage.create(source.selector, SQLITE_FIXTURE);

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

      // Assert that `setContents(Selector, Selector)` resolves.
      await local.storage.setContents(resource.selector, source.selector);

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the local instance.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector, Selector (non-existing))', async () => {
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

      const source = new Resource({
        storage: remote.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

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

      // Assert that `setContents(Selector, Selector)` rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.setContents(resource.selector, source.selector),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector (cached), ByteStream)', async () => {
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

      // Assert that `setContents(Selector (cached), ByteStream)` resolves.
      await local.storage.setContents(
        resource.selector,
        binaryToByteStream(SQLITE_FIXTURE),
      );

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the local instance.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector (cached), Uint8Array)', async () => {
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

      // Assert that `setContents(Selector (cached), Uint8Array)` resolves.
      await local.storage.setContents(resource.selector, SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the local instance.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector (cached), Selector)', async () => {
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

      const source = new Resource({
        storage: remote.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await remote.storage.create(source.selector, SQLITE_FIXTURE);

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

      // Assert that `setContents(Selector (cached), Selector)` resolves.
      await local.storage.setContents(resource.selector, source.selector);

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the local instance.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector (cached), Selector (cached))', async () => {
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

      const source = new Resource({
        storage: remote.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await local.storage.create(source.selector, SQLITE_FIXTURE);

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

      // Assert that `setContents(Selector (cached), Selector (cached))` resolves.
      await local.storage.setContents(resource.selector, source.selector);

      // Assert that the contents of the Resource were updated on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the contents of the Resource were updated on the local instance.
      expect(
        await local.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('setContents(Selector (cached), Selector (non-existing))', async () => {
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

      const source = new Resource({
        storage: remote.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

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

      // Assert that `setContents(Selector (cached), Selector (non-existing))`
      // rejects with a `ResourceNotFoundError`.
      expect(
        local.storage.setContents(resource.selector, source.selector),
      ).rejects.toThrow(ResourceNotFoundError);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
