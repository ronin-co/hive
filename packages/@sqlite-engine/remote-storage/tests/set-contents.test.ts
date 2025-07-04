import { describe, expect, test } from 'bun:test';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import { ResourceNotFoundError, SQLITE_FIXTURE } from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';
import { RemoteStorage } from '@/index';

describe('RemoteStorage', () => {
  test('setContents(Database, ByteStream)', async () => {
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

      await remote.storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `setContents` resolves.
      await local.storage.setContents(selector, binaryToByteStream(SQLITE_FIXTURE));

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

      await remote.storage.query(selector, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `setContents` resolves.
      await local.storage.setContents(selector, SQLITE_FIXTURE);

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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      await remote.storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `setContents` resolves.
      await local.storage.setContents(resource, source);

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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      await remote.storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `setContents` resolves.
      await local.storage.setContents(resource, source);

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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      await remote.storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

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

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      await local.storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `setContents` resolves.
      await local.storage.setContents(resource, binaryToByteStream(SQLITE_FIXTURE));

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

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      await local.storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      await local.storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `setContents` resolves.
      await local.storage.setContents(resource, source);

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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(source, {
        contents: SQLITE_FIXTURE,
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      await local.storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

      // Assert that `setContents` resolves.
      await local.storage.setContents(resource, source);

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

      const source = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      const resource = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await local.storage.create(resource, {
        contents: SQLITE_FIXTURE,
      });

      await local.storage.query(resource, {
        statements: ['CREATE TABLE samples (sample TEXT);'],
        transaction: 'DEFERRED',
        raw: false,
      });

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
});
