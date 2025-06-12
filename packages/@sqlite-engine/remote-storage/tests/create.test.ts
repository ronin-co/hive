import { describe, expect, test } from 'bun:test';
import { RemoteStorage } from '@/index';
import { BunDriver } from '@sqlite-engine/bun-driver';
import { MemoryStorage } from '@sqlite-engine/memory-storage';
import {
  Resource,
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

      const resource = new Resource({
        storage: local.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Assert that `.create(Selector, ByteStream)` resolves a `Resource`.
      expect(
        local.storage.create(resource.selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).resolves.toBeInstanceOf(Resource);

      // Assert that the Resource was created on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Resource is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(resource.selector)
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

      const resource = new Resource({
        storage: local.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      // Assert that `.create(Selector, Uint8Array)` resolves a `Resource`.
      expect(
        local.storage.create(resource.selector, SQLITE_FIXTURE),
      ).resolves.toBeInstanceOf(Resource);

      // Assert that the Resource was created on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Resource is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(resource.selector)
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

      const source = new Resource({
        storage: local.storage,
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

      // Assert that `.create(Selector, Selector)` resolves a `Resource`.
      expect(
        local.storage.create(resource.selector, source.selector),
      ).resolves.toBeInstanceOf(Resource);

      // Assert that the Resource was created on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Resource is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(resource.selector)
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

      const source = new Resource({
        storage: local.storage,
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

      // Assert that `.create(Selector, Selector (cached))` resolves a
      // `Resource`.
      expect(
        local.storage.create(resource.selector, source.selector),
      ).resolves.toBeInstanceOf(Resource);

      // Assert that the Resource was created on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Resource is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(resource.selector)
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

      const source = new Resource({
        storage: local.storage,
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

      // Assert that `.create(Selector, Selector (non-existing))` rejects with
      // a `ResourceNotFoundError`.
      expect(local.storage.create(resource.selector, source.selector)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the Resource was not created on the remote instance.
      expect(remote.storage.has(resource.selector)).resolves.toBe(false);

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector, Resource)', async () => {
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
        storage: local.storage,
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

      // Assert that `.create(Selector, Resource)` resolves a `Resource`.
      expect(local.storage.create(resource.selector, source)).resolves.toBeInstanceOf(
        Resource,
      );

      // Assert that the Resource was created on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Resource is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(resource.selector)
          .then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector, Resource (cached))', async () => {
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
        storage: local.storage,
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

      // Assert that `.create(Selector, Resource (cached))` resolves
      // a `Resource`.
      expect(local.storage.create(resource.selector, source)).resolves.toBeInstanceOf(
        Resource,
      );

      // Assert that the Resource was created on the remote instance.
      expect(
        await remote.storage.getContents(resource.selector).then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);

      // Assert that the Resource is replicated locally.
      expect(
        await (local.storage as RemoteStorage)
          .cache!.getContents(resource.selector)
          .then(byteStreamToBinary),
      ).toEqual(SQLITE_FIXTURE);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector, Resource (non-existing))', async () => {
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
        storage: local.storage,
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

      // Assert that `.create(Selector, Selector (non-existing))` rejects with
      // a `ResourceNotFoundError`.
      expect(local.storage.create(resource.selector, source)).rejects.toThrow(
        ResourceNotFoundError,
      );

      // Assert that the Resource was not created on the remote instance.
      expect(remote.storage.has(resource.selector)).resolves.toBe(false);

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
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

      const resource = new Resource({
        storage: local.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await remote.storage.create(resource.selector, SQLITE_FIXTURE);

      // Assert that `.create(Selector (existing), ByteStream)` rejects with a
      // `ResourceExistsError`.
      expect(
        local.storage.create(resource.selector, binaryToByteStream(SQLITE_FIXTURE)),
      ).rejects.toThrow(ResourceExistsError);

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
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

      const resource = new Resource({
        storage: local.storage,
        selector: new Selector({
          type: 'database',
          id: crypto.randomUUID(),
        }),
      });

      await remote.storage.create(resource.selector, SQLITE_FIXTURE);

      // Assert that `.create(Selector (existing), Uint8Array)` rejects with a
      // `ResourceExistsError`.
      expect(local.storage.create(resource.selector, SQLITE_FIXTURE)).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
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

      const source = new Resource({
        storage: local.storage,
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

      // Assert that `.create(Selector (existing), Selector)` rejects with a
      // `ResourceExistsError`.
      expect(local.storage.create(resource.selector, source.selector)).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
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

      const source = new Resource({
        storage: local.storage,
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

      // Assert that `.create(Selector (existing), Selector (cached))` rejects
      // with a `ResourceExistsError`.
      expect(local.storage.create(resource.selector, source.selector)).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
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

      const source = new Resource({
        storage: local.storage,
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

      // Assert that `.create(Selector (existing), Selector (non-existing))`
      // rejects with a `ResourceExistsError`.
      expect(local.storage.create(resource.selector, source.selector)).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector (existing), Resource)', async () => {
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
        storage: local.storage,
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

      // Assert that `.create(Selector (existing), Resource)` rejects with a
      // `ResourceExistsError`.
      expect(local.storage.create(resource.selector, source)).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector (existing), Resource (cached))', async () => {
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
        storage: local.storage,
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

      // Assert that `.create(Selector (existing), Resource (cached))` rejects
      // with a `ResourceExistsError`.
      expect(local.storage.create(resource.selector, source)).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });

  test('create(Selector (existing), Resource (non-existing))', async () => {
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
        storage: local.storage,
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

      // Assert that `.create(Selector (existing), Resource (non-existing))`
      // rejects with a `ResourceNotFoundError`.
      expect(local.storage.create(resource.selector, source)).rejects.toThrow(
        ResourceExistsError,
      );

      // Assert that the Resource is not replicated locally.
      expect(
        (local.storage as RemoteStorage).cache!.has(resource.selector),
      ).resolves.toBe(false);
    } finally {
      await local.stop();

      server.stop();
      await remote.stop();
    }
  });
});
