import { describe, expect, test } from 'bun:test';
import { RemoteStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Database,
  ResourceExistsError,
  ResourceNotFoundError,
  SQLITE_FIXTURE,
} from '@sqlite-engine/sdk';
import { Server } from '@sqlite-engine/server';
import { binaryToByteStream, byteStreamToBinary } from '@sqlite-engine/streams';
import getPort from 'get-port';
import { Engine, Selector } from 'sqlite-engine';

describe('RemoteStorage', () => {
  test('create(Selector, ByteStream)', async () => {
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

      // Assert that `.create(Selector, ByteStream)` resolves a `Database`.
      expect(
        local.storage.create(selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).resolves.toBeInstanceOf(Database);

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(selector)
          .then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector, Uint8Array)', async () => {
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

      // Assert that `.create(Selector, Uint8Array)` resolves a `Database`.
      expect(local.storage.create(selector, SQLITE_FIXTURE)).resolves.toBeInstanceOf(
        Database,
      );

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(selector)
          .then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector, Selector)', async () => {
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

      await remote.storage.create(source, SQLITE_FIXTURE);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `.create(Selector, Selector)` resolves a `Database`.
      expect(local.storage.create(selector, source)).resolves.toBeInstanceOf(Database);

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(selector)
          .then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector, Selector (cached))', async () => {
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

      await local.storage.create(source, SQLITE_FIXTURE);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `.create(Selector, Selector (cached))` resolves a
      // `Database`.
      expect(local.storage.create(selector, source)).resolves.toBeInstanceOf(Database);

      // Assert that the Database was created on the remote instance.
      expect(await remote.storage.getContents(selector).then(byteStreamToBinary)).toEqual(
        SQLITE_FIXTURE,
      );

      // Assert that the Database is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(selector)
          .then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector, Selector (non-existing))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      // Assert that `.create(Selector, Selector (non-existing))` rejects with
      // a `ResourceNotFoundError`.
      expect(local.storage.create(selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the Database was not created on the remote instance.
      expect(remote.storage.has(selector)).resolves.toBe(false);

      // Assert that the Database is not replicated locally.
      expect((local.storage as RemoteStorage).cache!.has(selector)).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector (existing), ByteStream)', async () => {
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

      await remote.storage.create(selector, SQLITE_FIXTURE);

      // Assert that `.create(Selector (existing), ByteStream)` rejects with
      // a `ResourceExistsError`.
      expect(
        local.storage.create(selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect((local.storage as RemoteStorage).cache!.has(selector)).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector (existing), Uint8Array)', async () => {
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

      await remote.storage.create(selector, SQLITE_FIXTURE);

      // Assert that `.create(Selector (existing), Uint8Array)` rejects with a
      // `ResourceExistsError`.
      expect(local.storage.create(selector, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that the Database is not replicated locally.
      expect((local.storage as RemoteStorage).cache!.has(selector)).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector (existing), Selector)', async () => {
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

      await remote.storage.create(source, SQLITE_FIXTURE);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, SQLITE_FIXTURE);

      // Assert that `.create(Selector (existing), Selector)` rejects with a
      // `ResourceExistsError`.
      expect(local.storage.create(selector, source)).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect((local.storage as RemoteStorage).cache!.has(selector)).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector (existing), Selector (cached))', async () => {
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

      await local.storage.create(source, SQLITE_FIXTURE);

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, SQLITE_FIXTURE);

      // Assert that `.create(Selector (existing), Selector (cached))` rejects
      // with a `ResourceExistsError`.
      expect(local.storage.create(selector, source)).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect((local.storage as RemoteStorage).cache!.has(selector)).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector (existing), Selector (non-existing))', async () => {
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

      const selector = new Selector({
        type: 'database',
        id: crypto.randomUUID(),
      });

      await remote.storage.create(selector, SQLITE_FIXTURE);

      // Assert that `.create(Selector (existing), Selector (non-existing))`
      // rejects with a `ResourceExistsError`.
      expect(local.storage.create(selector, source)).rejects.toThrow(ResourceExistsError);

      // Assert that the Database is not replicated locally.
      expect((local.storage as RemoteStorage).cache!.has(selector)).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
